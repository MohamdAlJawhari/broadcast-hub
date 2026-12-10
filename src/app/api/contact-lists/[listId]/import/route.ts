import { handleError } from "@/lib/handle-error";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    try {
        return NextResponse.json({ message: "Not implemented" }, { status: 501 })
    } catch (err) {
        return handleError(err);
    }
}