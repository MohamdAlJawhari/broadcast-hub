import { Prisma } from "@/generated/prisma/client";
import { BroadcastRepository } from "@/repository/broadcast.repository";
import { ContactRepository } from "@/repository/contact.repository";
import { AttachmentRepository } from "@/repository/attachment.repository";
import { WhatsappSessionRepository } from "@/repository/whatsapp-session.repository";
import { ContactListService } from "@/services/contact-list.service";
import { findPlaceholders, renderMessage } from "@/lib/template";
import logger from "@/lib/logger";
import NotFoundException from "@/exceptions/not_found";
import ConflictException from "@/exceptions/conflict-exception";
import PreconditionFailedException from "@/exceptions/precondition-failed-exception";
import UnprocessableException from "@/exceptions/unprocessable-exception";
import type { BroadcastStatus, ErrorCategory, RecipientStatus } from "@/generated/prisma/enums";
import type { SafeUser } from "@/types/user";
import type { BroadcastCreateInput, BroadcastPreviewInput } from "@/types/broadcast";

// customFields is stored as JSON; treat anything that isn't an object as "no fields"
const asFields = (value: unknown): Record<string, unknown> | null =>
    value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

const isEmpty = (v: unknown) => v === null || v === undefined || String(v).trim() === "";

// 409: the partial unique index one_active_broadcast_per_user rejected a second RUNNING or PAUSED broadcast
async function withActiveConflict<T>(run: () => Promise<T>): Promise<T> {
    try {
        return await run();
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
            throw new ConflictException("You already have a running or paused broadcast");
        }
        throw err;
    }
}

// Every custom field key used by any row, in first-seen order (CSV columns)
const fieldKeys = (rows: { customFields: unknown }[]) => {
    const keys = new Set<string>();
    for (const r of rows) for (const k of Object.keys(asFields(r.customFields) ?? {})) keys.add(k);
    return [...keys];
};

export class BroadcastService {
    // Preview (dry run, nothing saved) 

    static async preview(userId: string, input: BroadcastPreviewInput) {
        await ContactListService.get(input.list_id, userId); // 404 if not theirs

        const placeholders = findPlaceholders(input.message_text);
        const fields = await ContactRepository.findFieldKeys(input.list_id);
        const valid = await ContactRepository.findValidForBroadcast(input.list_id);
        const invalidCount = await ContactRepository.countInvalid(input.list_id);

        // Which contact to render with: the one asked for, or the first valid one
        let sample: { id: number; customFields: unknown } | null = valid[0] ?? null;
        if (input.contact_id) {
            sample = await ContactRepository.findById(input.contact_id, input.list_id);
            if (!sample) throw new NotFoundException("Contact not found");
        }

        return {
            rendered_message: renderMessage(input.message_text, asFields(sample?.customFields)),
            sample_contact_id: sample?.id ?? null,
            will_send_to: valid.length,
            will_skip_invalid: invalidCount,
            unknown_placeholders: placeholders.filter((p) => !fields.includes(p)),
            contacts_missing_values: valid.filter((c) => {
                const f = asFields(c.customFields);
                return placeholders.some((p) => isEmpty(f?.[p]));
            }).length,
        };
    }

    // Create (and start) 

    static async create(user: SafeUser, input: BroadcastCreateInput) {
        // 404: the list and the attachment must be the caller's
        await ContactListService.get(input.list_id, user.id);
        if (input.attachment_id) {
            const attachment = await AttachmentRepository.findById(input.attachment_id, user.id);
            if (!attachment) throw new NotFoundException("Attachment not found");
        }

        // 412: nothing can be sent without a connected WhatsApp
        const session = await WhatsappSessionRepository.findByUser(user.id);
        if (session?.state !== "CONNECTED") {
            throw new PreconditionFailedException("WhatsApp is not connected");
        }

        // 422: every placeholder must exist in the list, and there must be someone to send to
        const fields = await ContactRepository.findFieldKeys(input.list_id);
        const unknown = findPlaceholders(input.message_text).filter((p) => !fields.includes(p));
        if (unknown.length) {
            throw new UnprocessableException(`Unknown placeholders: ${unknown.join(", ")}`);
        }
        const valid = await ContactRepository.findValidForBroadcast(input.list_id);
        if (valid.length === 0) throw new UnprocessableException("The list has no valid contacts");

        // Snapshot: recipients keep their own copy of phone + fields, even if the list changes later
        const broadcast = await withActiveConflict(() => BroadcastRepository.createWithRecipients(
            {
                userId: user.id,
                listId: input.list_id,
                messageText: input.message_text,
                attachmentId: input.attachment_id ?? null,
            },
            valid.map((c) => ({
                phoneNumber: c.phoneNumber,
                customFields: (asFields(c.customFields) ?? undefined) as Prisma.InputJsonValue | undefined,
            }))
        ));
        logger.info("broadcast created", {
            userId: user.id,
            broadcastId: broadcast.id,
            listId: input.list_id,
            recipients: valid.length,
            attachmentId: input.attachment_id ?? null,
        });
        return broadcast;
    }

    // New broadcast to this one's failed (and skipped) recipients: same message, same attachment (shared, not copied)
    static async retry(user: SafeUser, id: number, includeSkipped: boolean) {
        const original = await this.get(id, user.id);

        const session = await WhatsappSessionRepository.findByUser(user.id);
        if (session?.state !== "CONNECTED") throw new PreconditionFailedException("WhatsApp is not connected");

        const targets = await BroadcastRepository.findRetryable(id, includeSkipped);
        if (targets.length === 0) throw new UnprocessableException("There are no recipients to retry");

        const broadcast = await withActiveConflict(() => BroadcastRepository.createWithRecipients(
            {
                userId: user.id,
                listId: original.listId, // may be null if the list was deleted
                messageText: original.messageText,
                attachmentId: original.attachmentId,
            },
            targets.map((r) => ({
                phoneNumber: r.phoneNumber,
                customFields: (asFields(r.customFields) ?? undefined) as Prisma.InputJsonValue | undefined,
            }))
        ));
        logger.info("broadcast retry created", {
            userId: user.id,
            broadcastId: broadcast.id,
            fromBroadcastId: id,
            recipients: targets.length,
            includeSkipped,
        });
        return broadcast;
    }

    // Read 

    static async list(userId: string, page: number, limit: number, status?: BroadcastStatus, listId?: number) {
        return BroadcastRepository.findManyByUser(userId, page, limit, status, listId);
    }

    static async get(id: number, userId: string) {
        const broadcast = await BroadcastRepository.findById(id, userId);
        if (!broadcast) throw new NotFoundException("Broadcast not found");
        return broadcast;
    }

    static async progress(id: number, userId: string) {
        await this.get(id, userId);
        const c = await BroadcastRepository.countByStatus(id);
        const total = c.PENDING + c.SUBMITTED + c.FAILED + c.SKIPPED;
        const done = total - c.PENDING;
        return {
            total,
            pending: c.PENDING,
            submitted: c.SUBMITTED,
            failed: c.FAILED,
            skipped: c.SKIPPED,
            percent_done: total ? Math.round((done / total) * 1000) / 10 : 0, // one decimal, e.g. 42.5
        };
    }

    static async recipients(id: number, userId: string, page: number, limit: number, status?: RecipientStatus, q?: string, errorCategory?: ErrorCategory) {
        await this.get(id, userId);
        return BroadcastRepository.findRecipients(id, page, limit, status, q, errorCategory);
    }

    // For the SSE stream: what the client needs to know, in one call
    static async snapshot(id: number, userId: string) {
        const broadcast = await this.get(id, userId);
        return {
            status: broadcast.status,
            pause_reason: broadcast.pauseReason,
            done: broadcast.status === "COMPLETED" || broadcast.status === "STOPPED",
            progress: await this.progress(id, userId),
        };
    }

    // Exports (rows + columns; the route turns them into CSV)

    static async reportRows(id: number, userId: string) {
        await this.get(id, userId);
        const recipients = await BroadcastRepository.findAllRecipients(id);
        const fixed = ["phone_number", "status", "error_category", "failure_reason", "processed_at"];
        const fields = fieldKeys(recipients).filter((k) => !fixed.includes(k));
        return {
            columns: ["phone_number", ...fields, ...fixed.slice(1)],
            rows: recipients.map((r) => ({
                ...asFields(r.customFields),
                phone_number: r.phoneNumber,
                status: r.status,
                error_category: r.errorCategory,
                failure_reason: r.failureReason,
                processed_at: r.processedAt?.toISOString() ?? null,
            })),
        };
    }

    // Same shape as an import file: phone_number + the original custom fields
    static async retryFileRows(id: number, userId: string) {
        await this.get(id, userId);
        const recipients = await BroadcastRepository.findRetryable(id, true);
        const fields = fieldKeys(recipients).filter((k) => k !== "phone_number");
        return {
            columns: ["phone_number", ...fields],
            rows: recipients.map((r) => ({ ...asFields(r.customFields), phone_number: r.phoneNumber })),
        };
    }

    // Status changes 

    static async pause(id: number, userId: string, reason?: string) {
        await this.get(id, userId);
        const ok = await BroadcastRepository.updateStatusIf(id, ["RUNNING"], {
            status: "PAUSED",
            pauseReason: reason ?? "user_paused",
        });
        if (!ok) throw new ConflictException("Only a running broadcast can be paused");
        logger.info("broadcast paused", { userId, broadcastId: id, reason: reason ?? "user_paused" });
        return this.get(id, userId);
    }

    static async resume(id: number, userId: string) {
        await this.get(id, userId);
        const session = await WhatsappSessionRepository.findByUser(userId);
        if (session?.state !== "CONNECTED") throw new PreconditionFailedException("WhatsApp is not connected");

        const ok = await BroadcastRepository.updateStatusIf(id, ["PAUSED"], { status: "RUNNING", pauseReason: null });
        if (!ok) throw new ConflictException("Only a paused broadcast can be resumed");
        logger.info("broadcast resumed", { userId, broadcastId: id });
        return this.get(id, userId);
    }

    static async stop(id: number, userId: string) {
        await this.get(id, userId);
        const ok = await BroadcastRepository.updateStatusIf(id, ["RUNNING", "PAUSED"], {
            status: "STOPPED",
            endedAt: new Date(),
        });
        if (!ok) throw new ConflictException("This broadcast has already finished");
        await BroadcastRepository.skipPending(id);
        logger.info("broadcast stopped", { userId, broadcastId: id });
        return this.get(id, userId);
    }

    static async delete(id: number, userId: string) {
        const broadcast = await this.get(id, userId);
        if (broadcast.status === "RUNNING") throw new ConflictException("Pause or stop the broadcast before deleting it");
        await BroadcastRepository.delete(id);
        logger.info("broadcast deleted", { userId, broadcastId: id, status: broadcast.status });
    }

    // Used by WhatsappService (closes its TODOs) 

    static async pauseActiveFor(userId: string, reason: string) {
        const active = await BroadcastRepository.findActiveByUser(userId);
        if (!active) return;
        const ok = await BroadcastRepository.updateStatusIf(active.id, ["RUNNING"], { status: "PAUSED", pauseReason: reason });
        if (ok) logger.info("broadcast paused automatically", { userId, broadcastId: active.id, reason });
    }

    static async stopActiveFor(userId: string) {
        const active = await BroadcastRepository.findActiveByUser(userId);
        if (!active) return;
        const ok = await BroadcastRepository.updateStatusIf(active.id, ["RUNNING", "PAUSED"], { status: "STOPPED", endedAt: new Date() });
        if (!ok) return;
        await BroadcastRepository.skipPending(active.id);
        logger.info("broadcast stopped automatically", { userId, broadcastId: active.id, reason: "whatsapp_logout" });
    }
}