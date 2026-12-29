import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { ProfileUpdateSchema } from "@/types/auth";
import { UserService } from "@/services/user.service";

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser(req);
        return NextResponse.json(user, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}

export async function PATCH(req: NextRequest) {
    try {
        const user = await requireUser(req);
        const parsed = ProfileUpdateSchema.safeParse(await req.json());
        if (!parsed.success) {
            return NextResponse.json(
                { message: "Validation failed", details: parsed.error.issues.map(i => i.message) },
                { status: 400 }
            );
        }

        const updated = await UserService.updateProfile(user, parsed.data);
        return NextResponse.json(updated, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}