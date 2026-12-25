import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import BadRequestException from "@/exceptions/bad-request-exception";
import { AdminService } from "@/services/admin.service";
import { UserStatusQuerySchema } from "@/types/admin";

export async function GET(req: NextRequest) {
    try {
        await requireAdmin(req);
        const q = req.nextUrl.searchParams;
        const page = Math.max(1, Number(q.get("page")) || 1);
        const limit = Math.min(100, Math.max(1, Number(q.get("limit")) || 10));

        const rawStatus = q.get("status");
        let status;
        if (rawStatus) {
            const parsed = UserStatusQuerySchema.safeParse(rawStatus);
            if (!parsed.success) throw new BadRequestException("status must be pending, approved, rejected or blocked");
            status = parsed.data;
        }

        const { users, total } = await AdminService.list(page, limit, status, q.get("q") ?? undefined);
        return NextResponse.json({ data: users, meta: { page, limit, total } }, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}