import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { parseId } from "@/lib/params";
import BadRequestException from "@/exceptions/bad-request-exception";
import PayloadTooLargeException from "@/exceptions/payload-too-large-exception";
import { ContactService } from "@/services/contact.service";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export async function POST(req: NextRequest, { params }: { params: Promise<{ listId: string }> }) {
    try {
        const user = await requireUser(req);
        const listId = parseId((await params).listId, "Contact list");

        const form = await req.formData();
        const file = form.get("file");
        if (!(file instanceof File)) throw new BadRequestException("A file is required");
        if (file.size > MAX_FILE_SIZE) throw new PayloadTooLargeException("File is larger than 5 MB");

        const phoneColumn = (form.get("phone_column") as string | null) || undefined;
        const countryCode = (form.get("default_country_code") as string | null) || undefined;

        const result = await ContactService.importFile(listId, user, file, phoneColumn, countryCode);
        return NextResponse.json(result, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}