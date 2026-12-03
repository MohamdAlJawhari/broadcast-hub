import { NextRequest, NextResponse } from "next/server";
import { RegisterSchema } from "@/types/auth";
import { AuthService } from "@/services/auth.service";
import { AppException } from "@/exceptions/app-exception";

export async function POST(req: NextRequest) {
    try {
        const parsed = RegisterSchema.safeParse(await req.json());
        if (!parsed.success) {
            return NextResponse.json(
                { message: "Validation failed", details: parsed.error.issues.map(i => i.message) },
                { status: 400 }
            );
        }
        const user = await AuthService.register(parsed.data);
        return NextResponse.json(user, { status: 201 });
    } catch (err) {
        if (err instanceof AppException) {
            return NextResponse.json({ message: err.message, code: err.code }, { status: err.status });
        }
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}