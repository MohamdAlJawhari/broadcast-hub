import { requireUser } from "@/lib/auth";
import { csvResponse, toCsv } from "@/lib/csv";
import { handleError } from "@/lib/handle-error";
import { parseId } from "@/lib/params";
import { BroadcastService } from "@/services/broadcast.service";
import { NextRequest } from "next/server";

type Ctx = { params: Promise<{ broadcastId: string }> };

// Failed and skipped recipients, ready to import as a new list
export async function GET(req: NextRequest, { params }: Ctx) {
    try {
        const user = await requireUser(req);
        const id = parseId((await params).broadcastId, "Broadcast");
        const { columns, rows } = await BroadcastService.retryFileRows(id, user.id);
        return csvResponse(toCsv(columns, rows), `broadcast-${id}-retry-file.csv`);
    } catch (err) {
        return handleError(err);
    }
}
