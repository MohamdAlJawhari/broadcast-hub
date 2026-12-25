import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { ContactListService } from "@/services/contact-list.service";
import { ContactListInputSchema } from "@/types/contact-list";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser(req);
        const params = req.nextUrl.searchParams;
        const page = Math.max(1, Number(params.get("page")) || 1);
        const limit = Math.min(100, Math.max(1, Number(params.get("limit")) || 10));
        const q = params.get("q") ?? undefined;
        const { lists, total } = await ContactListService.list(user.id, page, limit, q);
        return NextResponse.json({ data: lists, meta: { page, limit, total } }, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser(req);
        const data = await req.json();
        const parsed = ContactListInputSchema.safeParse(data);
        if (!parsed.success) {
            return NextResponse.json(
                { message: "Validation failed", details: parsed.error.issues.map(i => i.message) },
                { status: 400 }
            );
        }
        const list = await ContactListService.create(user.id, parsed.data);
        return NextResponse.json(list, { status: 201 });
    } catch (err) {
        return handleError(err);
    }
}