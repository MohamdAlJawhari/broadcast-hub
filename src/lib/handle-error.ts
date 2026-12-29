import { NextResponse } from "next/server";
import { AppException } from "@/exceptions/app-exception";
import logger from "@/lib/logger";

export function handleError(err: unknown) {
    if (err instanceof AppException) {
        // Expected errors (4xx): useful when debugging, but not worth an error line
        logger.debug("request rejected", { status: err.status, code: err.code, message: err.message });
        return NextResponse.json({ message: err.message, code: err.code }, { status: err.status });
    }
    if (err instanceof SyntaxError) {
        logger.debug("request rejected: invalid JSON body");
        return NextResponse.json({ message: "Invalid JSON body", code: "invalid_json" }, { status: 400 });
    }
    logger.error("unhandled error", { err });
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
}
