import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { parseEnum, parseId } from "@/lib/params";
import { BroadcastService } from "@/services/broadcast.service";
import { ErrorCategorySchema, RecipientStatusSchema } from "@/types/broadcast";
import { NextRequest, NextResponse } from "next/server";

type Ctx = { params: Promise<{ broadcastId: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
    try {
        const user = await requireUser(req);
        const id = parseId((await params).broadcastId, "Broadcast");
        const q = req.nextUrl.searchParams;
        const page = Math.max(1, Number(q.get("page")) || 1);
        const limit = Math.min(100, Math.max(1, Number(q.get("limit")) || 10));
        const status = parseEnum(q.get("status"), RecipientStatusSchema, "status");
        const errorCategory = parseEnum(q.get("error_category"), ErrorCategorySchema, "error_category");
        const search = q.get("q") || undefined;

        const { recipients, total } = await BroadcastService.recipients(id, user.id, page, limit, status, search, errorCategory);
        return NextResponse.json({ data: recipients, meta: { page, limit, total } }, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}
