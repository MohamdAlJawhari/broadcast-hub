import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import BadRequestException from "@/exceptions/bad-request-exception";
import { AttachmentService } from "@/services/attachment.service";
import PayloadTooLargeException from "@/exceptions/payload-too-large-exception";

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser(req);
        const form = await req.formData();
        const MAX_UPLOAD = 101 * 1024 * 1024; // largest limit (100 MB) + room for form overhead
        const length = Number(req.headers.get("content-length") ?? 0);
        if (length > MAX_UPLOAD) throw new PayloadTooLargeException("File is larger than 100 MB");
        const file = form.get("file");
        if (!(file instanceof File)) throw new BadRequestException("A file is required");

        const attachment = await AttachmentService.upload(user, file);
        return NextResponse.json(attachment, { status: 201 });
    } catch (err) {
        return handleError(err);
    }
}