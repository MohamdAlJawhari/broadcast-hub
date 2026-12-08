import { NextResponse } from "next/server";
import { AppException } from "@/exceptions/app-exception";

export function handleError(err: unknown) {
    if (err instanceof AppException) {
        return NextResponse.json({ message: err.message, code: err.code }, { status: err.status });
    }
    if (err instanceof SyntaxError) {
        return NextResponse.json({ message: "Invalid JSON body", code: "invalid_json" }, { status: 400 });
    }
    console.error(err);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
}