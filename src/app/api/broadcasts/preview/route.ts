import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/handle-error";
import { BroadcastService } from "@/services/broadcast.service";
import { BroadcastPreviewSchema } from "@/types/broadcast";
import { NextRequest, NextResponse } from "next/server";

// Dry run: nothing is saved
export async function POST(req: NextRequest) {
    try {
        const user = await requireUser(req);
        const parsed = BroadcastPreviewSchema.safeParse(await req.json());
        if (!parsed.success) {
            return NextResponse.json(
                { message: "Validation failed", details: parsed.error.issues.map((i) => i.message) },
                { status: 400 }
            );
        }
        const preview = await BroadcastService.preview(user.id, parsed.data);
        return NextResponse.json(preview, { status: 200 });
    } catch (err) {
        return handleError(err);
    }
}
