import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { AuthService } from "@/services/auth.service";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser(req);
        const result = await AuthService.createStreamToken(user);
        return NextResponse.json(result, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}