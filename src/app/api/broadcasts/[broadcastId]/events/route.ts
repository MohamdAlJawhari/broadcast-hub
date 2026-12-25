import { NextRequest } from "next/server";
import { requireStreamUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { parseId } from "@/lib/params";
import logger from "@/lib/logger";
import NotFoundException from "@/exceptions/not_found";
import { BroadcastService } from "@/services/broadcast.service";

type Ctx = { params: Promise<{ broadcastId: string }> };

// Events: progress (when the counters change), status (status / pause_reason change),
// done (broadcast finished; the stream then closes)
export async function GET(req: NextRequest, { params }: Ctx) {
    try {
        const user = await requireStreamUser(req);
        const id = parseId((await params).broadcastId, "Broadcast");
        await BroadcastService.get(id, user.id); // 404 before the stream opens

        const encoder = new TextEncoder();
        let timer: ReturnType<typeof setInterval> | undefined;

        const stream = new ReadableStream({
            start(controller) {
                let lastStatus: string | null = null;
                let lastProgress: string | null = null;
                let closed = false;

                const close = () => {
                    if (closed) return;
                    closed = true;
                    clearInterval(timer);
                    try { controller.close(); } catch { }
                };
                const write = (text: string) => { if (!closed) controller.enqueue(encoder.encode(text)); };
                const send = (event: string, data: unknown) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

                const check = async () => {
                    try {
                        const snap = await BroadcastService.snapshot(id, user.id);

                        const status = JSON.stringify({ status: snap.status, pause_reason: snap.pause_reason });
                        if (status !== lastStatus) { lastStatus = status; send("status", JSON.parse(status)); }

                        // Polling every 2s is the throttle: at most one progress event per tick
                        const progress = JSON.stringify(snap.progress);
                        if (progress !== lastProgress) { lastProgress = progress; send("progress", snap.progress); }

                        if (snap.done) {
                            send("done", { status: snap.status });
                            close();
                            return;
                        }
                        write(": ping\n\n"); // keeps the connection alive through proxies
                    } catch (err) {
                        logger.error("broadcast events check failed", { userId: user.id, broadcastId: id, err });
                        // Deleted while streaming: nothing left to report
                        if (err instanceof NotFoundException) close();
                    }
                };

                check();
                timer = setInterval(check, 2000);
                req.signal.addEventListener("abort", close);
            },
            cancel() { clearInterval(timer); },
        });

        return new Response(stream, {
            headers: {
                "Content-Type": "text/event-stream",
                "Cache-Control": "no-cache, no-transform",
                Connection: "keep-alive",
            },
        });
    } catch (err) {
        return handleError(err);
    }
}
