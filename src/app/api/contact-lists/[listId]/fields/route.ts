import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { parseId } from "@/lib/params";
import { ContactService } from "@/services/contact.service";

export async function GET(req: NextRequest, { params }: { params: Promise<{ listId: string }> }) {
    try {
        const user = await requireUser(req);
        const listId = parseId((await params).listId, "Contact list");
        const fields = await ContactService.getFieldKeys(listId, user.id);
        return NextResponse.json({ fields }, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}