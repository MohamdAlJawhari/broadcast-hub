import prisma from "@/lib/db";
import { ContactList, Prisma } from "@/generated/prisma/client";
import { ContactListInput } from "@/types/contact-list";

export class ContactListRepository {
    static async findManyByUser(userId: string, page: number, limit: number, q?: string) {
        const where: Prisma.ContactListWhereInput = {
            userId,
            ...(q && { name: { contains: q, mode: "insensitive" } }), // mode: "insensitive" is for case-insensitive search
        };

        const [lists, total] = await prisma.$transaction([
            prisma.contactList.findMany({
                where,
                include: { _count: { select: { contacts: true } } },
                orderBy: { createdAt: "desc" },
                skip: (page - 1) * limit,
                take: limit,
            }),
            prisma.contactList.count({ where }),
        ]);

        return { lists, total };
    }

    static async findById(listId: number, userId: string) {
        return prisma.contactList.findFirst({
            where: { id: listId, userId },
            include: { _count: { select: { contacts: true } } },
        });
    }

    static async create(userId: string, data: ContactListInput): Promise<ContactList> {
        return prisma.contactList.create({
            data: { userId, name: data.name, description: data.description },
        });
    }
    
    static async update(listId: number, userId: string, data: Prisma.ContactListUpdateInput): Promise<ContactList> {
        return prisma.contactList.update({ where: { id: listId, userId }, data });
    }

    static async delete(listId: number, userId: string): Promise<ContactList> {
        return prisma.contactList.delete({ where: { id: listId, userId } });
    }
}