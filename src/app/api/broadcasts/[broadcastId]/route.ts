import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { parseId } from "@/lib/params";
import { BroadcastService } from "@/services/broadcast.service";
import { NextRequest, NextResponse } from "next/server";

type Ctx = { params: Promise<{ broadcastId: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
    try {
        const user = await requireUser(req);
        const id = parseId((await params).broadcastId, "Broadcast");
        const broadcast = await BroadcastService.get(id, user.id);
        return NextResponse.json(broadcast, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
    try {
        const user = await requireUser(req);
        const id = parseId((await params).broadcastId, "Broadcast");
        await BroadcastService.delete(id, user.id); // 409 while running
        return new NextResponse(null, { status: 204 });
    } catch (err) {
        return handleError(err);
    }
}
