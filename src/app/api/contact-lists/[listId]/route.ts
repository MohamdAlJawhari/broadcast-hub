import NotFoundException from "@/exceptions/not_found";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { ContactListService } from "@/services/contact-list.service";
import { ContactListInputSchema } from "@/types/contact-list";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest, { params }: { params: Promise<{ listId: string }> }) {
    try {
        const user = await requireUser(req);
        const { listId } = await params;
        const id = Number(listId);
        if (!Number.isInteger(id)) throw new NotFoundException("Contact list not found");
        const contactList = await ContactListService.get(id, user.id);

        return NextResponse.json(contactList);
    } catch (err) {
        return handleError(err);
    }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ listId: string }> }) {
    try {
        const user = await requireUser(req);
        const { listId } = await params;
        const id = Number(listId);
        if (!Number.isInteger(id)) throw new NotFoundException("Contact list not found");
        const parsed = ContactListInputSchema.safeParse(await req.json());
        if (!parsed.success) {
            return NextResponse.json(
                { message: "Validation failed", details: parsed.error.issues.map(i => i.message) },
                { status: 400 }
            );
        }
        const updated = await ContactListService.update(id, user.id, parsed.data);
        return NextResponse.json(updated, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ listId: string }> }) {
    try {
        const user = await requireUser(req);
        const { listId } = await params;
        const id = Number(listId);
        if (!Number.isInteger(id)) throw new NotFoundException("Contact list not found");
        await ContactListService.delete(id, user.id);
        return new NextResponse(null, { status: 204 });
    } catch (err) {
        return handleError(err);
    }
}