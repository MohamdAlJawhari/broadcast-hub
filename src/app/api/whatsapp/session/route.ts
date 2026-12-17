import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { WhatsappService } from "@/services/whatsapp.service";

// whatsapp/session/route.ts
export async function GET(req: NextRequest) {
    try {
        const user = await requireUser(req);
        return NextResponse.json(await WhatsappService.getSession(user.id), { status: 200 });
    } catch (err) { return handleError(err); }
}

export async function DELETE(req: NextRequest) {
    try {
        const user = await requireUser(req);
        await WhatsappService.logout(user.id);
        return new NextResponse(null, { status: 204 });
    } catch (err) { return handleError(err); }
}

/** 
whatsapp/session   DONE
GET
200 the session
401, 403

whatsapp/session   DONE
DELETE
204 (log out, wipe credentials)
401, 403

whatsapp/session/connect   DONE
POST
202 the session
409 already connected or connecting

whatsapp/session/qr   DONE
GET
200 { qr, expires_at }
404 no QR right now

whatsapp/session/disconnect   DONE
POST
200 the session
401, 403

whatsapp/session/events
GET (SSE)
later
stream token
*/