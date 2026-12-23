import prisma from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import type { BroadcastStatus, ErrorCategory, RecipientStatus } from "@/generated/prisma/enums";

export class BroadcastRepository {
    // For the API 
    static async findManyByUser(userId: string, page: number, limit: number, status?: BroadcastStatus, listId?: number) {
        const where: Prisma.BroadcastWhereInput = {
            userId,
            ...(status && { status }),
            ...(listId && { listId }),
        };
        const [broadcasts, total] = await prisma.$transaction([
            prisma.broadcast.findMany({
                where,
                include: { list: { select: { name: true } }, _count: { select: { recipients: true } } },
                orderBy: { startedAt: "desc" },
                skip: (page - 1) * limit,
                take: limit,
            }),
            prisma.broadcast.count({ where }),
        ]);
        return { broadcasts, total };
    }

    static async findActiveByUser(userId: string) {
        return prisma.broadcast.findFirst({ where: { userId, status: { in: ["RUNNING", "PAUSED"] } } });
    }

    static async findById(id: number, userId: string) {
        return prisma.broadcast.findFirst({
            where: { id, userId },
            include: { list: { select: { name: true } }, _count: { select: { recipients: true } } },
        });
    }

    static async createWithRecipients(
        data: { userId: string; listId: number | null; messageText: string; attachmentId?: number | null },
        recipients: { phoneNumber: string; customFields: Prisma.InputJsonValue | undefined }[]
    ) {
        return prisma.$transaction(async (tx) => {
            const broadcast = await tx.broadcast.create({ data: { ...data, status: "RUNNING" } });
            await tx.broadcastRecipient.createMany({
                data: recipients.map((r) => ({ ...r, broadcastId: broadcast.id })),
                skipDuplicates: true,
            });
            return broadcast;
        });
    }

    // Returns true if the change happened, false if the status was something else
    static async updateStatusIf(id: number, from: BroadcastStatus[], data: Prisma.BroadcastUpdateManyMutationInput) {
        const result = await prisma.broadcast.updateMany({ where: { id, status: { in: from } }, data });
        return result.count === 1;
    }

    // Stop: everyone still waiting is skipped
    static async skipPending(broadcastId: number) {
        const result = await prisma.broadcastRecipient.updateMany({
            where: { broadcastId, status: "PENDING" },
            data: {
                status: "SKIPPED",
                errorCategory: "CANCELLED",
                failureReason: "Broadcast stopped before this recipient was reached.",
                processedAt: new Date(),
            },
        });
        return result.count;
    }

    static async countByStatus(broadcastId: number) {
        const groups = await prisma.broadcastRecipient.groupBy({
            by: ["status"],
            where: { broadcastId },
            _count: { _all: true },
        });
        const counts: Record<RecipientStatus, number> = { PENDING: 0, SUBMITTED: 0, FAILED: 0, SKIPPED: 0 };
        for (const g of groups) counts[g.status] = g._count._all;
        return counts;
    }

    static async findRecipients(broadcastId: number, page: number, limit: number, status?: RecipientStatus, q?: string, errorCategory?: ErrorCategory) {
        const where: Prisma.BroadcastRecipientWhereInput = {
            broadcastId,
            ...(status && { status }),
            ...(errorCategory && { errorCategory }),
            ...(q && { phoneNumber: { contains: q } }),
        };
        const [recipients, total] = await prisma.$transaction([
            prisma.broadcastRecipient.findMany({ where, orderBy: { id: "asc" }, skip: (page - 1) * limit, take: limit }),
            prisma.broadcastRecipient.count({ where }),
        ]);
        return { recipients, total };
    }

    // Every recipient, for the CSV report
    static async findAllRecipients(broadcastId: number) {
        return prisma.broadcastRecipient.findMany({ where: { broadcastId }, orderBy: { id: "asc" } });
    }

    // Failed (and optionally skipped) recipients, for the retry file and retry.
    // Invalid phones are left out: sending to them again can't work.
    static async findRetryable(broadcastId: number, includeSkipped: boolean) {
        return prisma.broadcastRecipient.findMany({
            where: {
                broadcastId,
                status: { in: includeSkipped ? ["FAILED", "SKIPPED"] : ["FAILED"] },
                OR: [{ errorCategory: null }, { errorCategory: { not: "INVALID_PHONE" } }],
            },
            orderBy: { id: "asc" },
        });
    }

    static async delete(id: number) {
        await prisma.broadcast.delete({ where: { id } }); // recipients go too (onDelete: Cascade)
    }

    // For the worker
    static async findRunning() {
        return prisma.broadcast.findMany({ where: { status: "RUNNING" }, select: { id: true, userId: true } });
    }

    static async findNextPending(broadcastId: number) {
        return prisma.broadcastRecipient.findFirst({
            where: { broadcastId, status: "PENDING" },
            orderBy: { id: "asc" },
        });
    }

    static async markSubmitted(recipientId: number) {
        await prisma.broadcastRecipient.update({
            where: { id: recipientId },
            data: { status: "SUBMITTED", processedAt: new Date() },
        });
    }

    static async markFailed(recipientId: number, category: ErrorCategory, message: string, reason: string) {
        await prisma.broadcastRecipient.update({
            where: { id: recipientId },
            data: { status: "FAILED", errorCategory: category, errorMessage: message, failureReason: reason, processedAt: new Date() },
        });
    }
}