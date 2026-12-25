import { z } from "zod";

export const BroadcastCreateSchema = z.object({
    list_id: z.number().int().positive(),
    message_text: z.string().trim().min(1).max(4096),
    attachment_id: z.number().int().positive().nullable().optional(),
});

export const BroadcastPreviewSchema = z.object({
    list_id: z.number().int().positive(),
    message_text: z.string().trim().min(1).max(4096),
    contact_id: z.number().int().positive().optional(),
});

export const PauseSchema = z.object({
    reason: z.string().trim().max(200).optional(),
});

export const RetrySchema = z.object({
    include_skipped: z.boolean().default(true),
});

export const BroadcastStatusSchema = z.enum(["RUNNING", "PAUSED", "STOPPED", "COMPLETED"]);
export const RecipientStatusSchema = z.enum(["PENDING", "SUBMITTED", "FAILED", "SKIPPED"]);
export const ErrorCategorySchema = z.enum([
    "CONNECTION", "RATE_LIMIT", "TIMEOUT", "NOT_ON_WHATSAPP", "MEDIA_UPLOAD",
    "SUBMISSION", "CANCELLED", "INVALID_PHONE", "UNKNOWN",
]);

export type BroadcastCreateInput = z.infer<typeof BroadcastCreateSchema>;
export type BroadcastPreviewInput = z.infer<typeof BroadcastPreviewSchema>;
export type PauseInput = z.infer<typeof PauseSchema>;
export type RetryInput = z.infer<typeof RetrySchema>;