import { NextRequest, NextResponse } from "next/server";
import { LoginSchema } from "@/types/auth";
import { AuthService } from "@/services/auth.service";
import { handleError } from "@/lib/handle-error";

export async function POST(req: NextRequest) {
    try {
        const parsed = LoginSchema.safeParse(await req.json());
        if (!parsed.success) {
            return NextResponse.json(
                { message: "Validation failed", details: parsed.error.issues.map(i => i.message) },
                { status: 400 }
            );
        }
        const result = await AuthService.login(parsed.data);
        return NextResponse.json(result, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}