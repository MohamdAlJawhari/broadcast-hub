import { NextRequest, NextResponse } from "next/server";
import { ChangePasswordSchema } from "@/types/auth";
import { AuthService } from "@/services/auth.service";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser(req);
        const parsed = ChangePasswordSchema.safeParse(await req.json());
        if (!parsed.success) {
            return NextResponse.json(
                { message: "Validation failed", details: parsed.error.issues.map(i => i.message) },
                { status: 400 }
            );
        }
        await AuthService.changePassword(user, parsed.data);
        return new NextResponse(null, { status: 204 });
    } catch (err) {
        return handleError(err);
    }
}