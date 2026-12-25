import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";

export async function GET(req: NextRequest) {
    try {
        await requireAdmin(req);
        return NextResponse.json({ message: "Not implemented" }, { status: 501 });
    } catch (err) {
        return handleError(err);
    }
}