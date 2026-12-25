import { NextRequest } from "next/server";
import { requireStreamUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import logger from "@/lib/logger";
import { WhatsappService } from "@/services/whatsapp.service";

// export const dynamic = "force-dynamic"; // never cache a live stream

export async function GET(req: NextRequest) {
    try {
        const user = await requireStreamUser(req);
        const encoder = new TextEncoder();
        let timer: ReturnType<typeof setInterval> | undefined;

        const stream = new ReadableStream({
            start(controller) {
                let lastState: string | null = null;
                let lastQr: string | null = null;
                let closed = false;

                const write = (text: string) => { if (!closed) controller.enqueue(encoder.encode(text)); };
                const send = (event: string, data: unknown) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

                const check = async () => {
                    try {
                        const snap = await WhatsappService.snapshot(user.id);
                        if (snap.state !== lastState) { lastState = snap.state; send("state", { state: snap.state }); }
                        if (snap.qr && snap.qr !== lastQr) send("qr", { qr: snap.qr, expires_at: snap.expires_at });
                        lastQr = snap.qr;
                        write(": ping\n\n"); // keeps the connection alive through proxies
                    } catch (err) {
                        logger.error("session events check failed", { userId: user.id, err });
                    }
                };

                check();
                timer = setInterval(check, 2000);

                req.signal.addEventListener("abort", () => {
                    closed = true;
                    clearInterval(timer);
                    try { controller.close(); } catch { }
                });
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