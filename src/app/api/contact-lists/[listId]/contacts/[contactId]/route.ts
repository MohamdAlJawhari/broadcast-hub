import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { parseId } from "@/lib/params";
import { ContactService } from "@/services/contact.service";
import { ContactInputSchema } from "@/types/contact-list";

type Ctx = { params: Promise<{ listId: string; contactId: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
    try {
        const user = await requireUser(req);
        const p = await params;
        const listId = parseId(p.listId, "Contact list");
        const contactId = parseId(p.contactId, "Contact");

        const parsed = ContactInputSchema.safeParse(await req.json());
        if (!parsed.success) {
            return NextResponse.json(
                { message: "Validation failed", details: parsed.error.issues.map((i) => i.message) },
                { status: 400 }
            );
        }
        const updated = await ContactService.update(contactId, listId, user, parsed.data);
        return NextResponse.json(updated, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
    try {
        const user = await requireUser(req);
        const p = await params;
        const listId = parseId(p.listId, "Contact list");
        const contactId = parseId(p.contactId, "Contact");

        await ContactService.delete(contactId, listId, user.id);
        return new NextResponse(null, { status: 204 });
    } catch (err) {
        return handleError(err);
    }
}