import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { parseId } from "@/lib/params";
import { BroadcastService } from "@/services/broadcast.service";
import { NextRequest, NextResponse } from "next/server";

type Ctx = { params: Promise<{ broadcastId: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
    try {
        const user = await requireUser(req);
        const id = parseId((await params).broadcastId, "Broadcast");
        const broadcast = await BroadcastService.resume(id, user.id);
        return NextResponse.json(broadcast, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}
