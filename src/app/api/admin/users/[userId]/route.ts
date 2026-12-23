import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { parseUuid } from "@/lib/params";
import { AdminService } from "@/services/admin.service";

type Ctx = { params: Promise<{ userId: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
    try {
        await requireAdmin(req);
        const userId = parseUuid((await params).userId, "User");
        return NextResponse.json(await AdminService.get(userId), { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
    try {
        const admin = await requireAdmin(req);
        const userId = parseUuid((await params).userId, "User");
        await AdminService.delete(admin.id, userId);
        return new NextResponse(null, { status: 204 });
    } catch (err) {
        return handleError(err);
    }
}