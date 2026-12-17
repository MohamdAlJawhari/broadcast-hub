import { NextRequest, NextResponse } from "next/server";
import { handleError } from "@/lib/handle-error";
import { WhatsappService } from "@/services/whatsapp.service";
import { requireUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser(req);
        return NextResponse.json(await WhatsappService.getQr(user.id), { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}