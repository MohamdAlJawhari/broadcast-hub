import { NextRequest, NextResponse } from "next/server";
import { LoginSchema } from "@/types/auth";
import { AuthService } from "@/services/auth.service";
import { AppException } from "@/exceptions/app-exception";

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
        if (err instanceof AppException) {
            return NextResponse.json({ message: err.message, code: err.code }, { status: err.status });
        }
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}