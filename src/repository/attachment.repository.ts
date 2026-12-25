import prisma from "@/lib/db";
import { Attachment, Prisma } from "@/generated/prisma/client";

export class AttachmentRepository {
    static async create(data: Prisma.AttachmentUncheckedCreateInput): Promise<Attachment> {
        return prisma.attachment.create({ data });
    }
    
    static async findById(id: number, userId: string) {
        return prisma.attachment.findFirst({ where: { id, userId } });
    }
}