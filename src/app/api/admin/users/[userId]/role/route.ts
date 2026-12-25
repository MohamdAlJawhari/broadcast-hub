import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { parseUuid } from "@/lib/params";
import { AdminService } from "@/services/admin.service";
import { RoleUpdateSchema } from "@/types/admin";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
    try {
        const admin = await requireAdmin(req);
        const userId = parseUuid((await params).userId, "User");
        const parsed = RoleUpdateSchema.safeParse(await req.json());
        if (!parsed.success) {
            return NextResponse.json(
                { message: "Validation failed", details: parsed.error.issues.map((i) => i.message) },
                { status: 400 }
            );
        }
        const user = await AdminService.changeRole(admin.id, userId, parsed.data.role);
        return NextResponse.json(user, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}