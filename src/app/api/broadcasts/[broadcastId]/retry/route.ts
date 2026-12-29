import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { parseId, readOptionalJson } from "@/lib/params";
import { BroadcastService } from "@/services/broadcast.service";
import { RetrySchema } from "@/types/broadcast";
import { NextRequest, NextResponse } from "next/server";

type Ctx = { params: Promise<{ broadcastId: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
    try {
        const user = await requireUser(req);
        const id = parseId((await params).broadcastId, "Broadcast");
        const parsed = RetrySchema.safeParse(await readOptionalJson(req)); // body is optional
        if (!parsed.success) {
            return NextResponse.json(
                { message: "Validation failed", details: parsed.error.issues.map((i) => i.message) },
                { status: 400 }
            );
        }
        const broadcast = await BroadcastService.retry(user, id, parsed.data.include_skipped);
        return NextResponse.json(broadcast, { status: 201 });
    } catch (err) {
        return handleError(err);
    }
}
