import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { WhatsappService } from "@/services/whatsapp.service";

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser(req);
        return NextResponse.json(await WhatsappService.disconnect(user.id), { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}