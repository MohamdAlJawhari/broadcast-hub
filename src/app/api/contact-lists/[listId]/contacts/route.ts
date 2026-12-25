import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { parseId, parseBool } from "@/lib/params";
import BadRequestException from "@/exceptions/bad-request-exception";
import { ContactService } from "@/services/contact.service";
import { AddContactsSchema } from "@/types/contact-list";

type Ctx = { params: Promise<{ listId: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
    try {
        const user = await requireUser(req);
        const listId = parseId((await params).listId, "Contact list");
        const q = req.nextUrl.searchParams;
        const page = Math.max(1, Number(q.get("page")) || 1);
        const limit = Math.min(100, Math.max(1, Number(q.get("limit")) || 10));
        const isValid = parseBool(q.get("is_valid"), "is_valid");
        const search = q.get("q") ?? undefined;

        const { contacts, total } = await ContactService.list(listId, user.id, page, limit, isValid, search);
        return NextResponse.json({ data: contacts, meta: { page, limit, total } }, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}

export async function POST(req: NextRequest, { params }: Ctx) {
    try {
        const user = await requireUser(req);
        const listId = parseId((await params).listId, "Contact list");
        const parsed = AddContactsSchema.safeParse(await req.json());
        if (!parsed.success) {
            return NextResponse.json(
                { message: "Validation failed", details: parsed.error.issues.map((i) => i.message) },
                { status: 400 }
            );
        }
        const result = await ContactService.add(listId, user, parsed.data);
        return NextResponse.json(result, { status: 200 }); // YAML: 200 with the import summary
    } catch (err) {
        return handleError(err);
    }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
    try {
        const user = await requireUser(req);
        const listId = parseId((await params).listId, "Contact list");
        const isValid = parseBool(req.nextUrl.searchParams.get("is_valid"), "is_valid");
        if (isValid === undefined) throw new BadRequestException("is_valid is required");

        const result = await ContactService.deleteByValidity(listId, user.id, isValid);
        return NextResponse.json(result, { status: 200 }); // { deleted: n }
    } catch (err) {
        return handleError(err);
    }
}