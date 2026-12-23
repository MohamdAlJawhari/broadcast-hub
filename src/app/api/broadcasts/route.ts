import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { parseEnum } from "@/lib/params";
import BadRequestException from "@/exceptions/bad-request-exception";
import { BroadcastService } from "@/services/broadcast.service";
import { BroadcastCreateSchema, BroadcastStatusSchema } from "@/types/broadcast";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser(req);
        const q = req.nextUrl.searchParams;
        const page = Math.max(1, Number(q.get("page")) || 1);
        const limit = Math.min(100, Math.max(1, Number(q.get("limit")) || 10));
        const status = parseEnum(q.get("status"), BroadcastStatusSchema, "status");
        const listIdParam = q.get("list_id");
        const listId = listIdParam ? Number(listIdParam) : undefined;
        if (listId !== undefined && (!Number.isInteger(listId) || listId < 1)) {
            throw new BadRequestException("list_id must be a positive integer");
        }

        const { broadcasts, total } = await BroadcastService.list(user.id, page, limit, status, listId);
        return NextResponse.json({ data: broadcasts, meta: { page, limit, total } }, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser(req);
        const parsed = BroadcastCreateSchema.safeParse(await req.json());
        if (!parsed.success) {
            return NextResponse.json(
                { message: "Validation failed", details: parsed.error.issues.map((i) => i.message) },
                { status: 400 }
            );
        }
        const broadcast = await BroadcastService.create(user, parsed.data);
        return NextResponse.json(broadcast, { status: 201 });
    } catch (err) {
        return handleError(err);
    }
}
