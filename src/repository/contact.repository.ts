import prisma from "@/lib/db";
import { Contact, Prisma } from "@/generated/prisma/client";

export class ContactRepository {
    static async findManyByList(listId: number, page: number, limit: number, isValid?: boolean, q?: string) {
        const where: Prisma.ContactWhereInput = {
            listId,
            ...(isValid !== undefined && { isValid }),
            ...(q && { phoneNumber: { contains: q } }),
        };
        const [contacts, total] = await prisma.$transaction([
            prisma.contact.findMany({ where, orderBy: { id: "asc" }, skip: (page - 1) * limit, take: limit }),
            prisma.contact.count({ where }),
        ]);
        return { contacts, total };
    }

    static async findById(contactId: number, listId: number) {
        return prisma.contact.findFirst({ where: { id: contactId, listId } });
    }

    static async createMany(rows: Prisma.ContactCreateManyInput[]) {
        const result = await prisma.contact.createMany({ data: rows, skipDuplicates: true });
        return result.count; // how many were actually inserted
    }

    static async update(contactId: number, listId: number, data: Prisma.ContactUpdateInput): Promise<Contact> {
        return prisma.contact.update({ where: { id: contactId, listId }, data });
    }

    static async delete(contactId: number, listId: number): Promise<Contact> {
        return prisma.contact.delete({ where: { id: contactId, listId } });
    }

    static async deleteManyByValidity(listId: number, isValid: boolean) {
        const result = await prisma.contact.deleteMany({ where: { listId, isValid } });
        return result.count; // YAML returns { deleted: count }
    }

    static async findFieldKeys(listId: number): Promise<string[]> {
        const rows = await prisma.$queryRaw<{ key: string }[]>`
            SELECT DISTINCT jsonb_object_keys("customFields") AS key
            FROM "Contact"
            WHERE "listId" = ${listId} AND jsonb_typeof("customFields") = 'object'
            ORDER BY key
        `;
        return rows.map((r) => r.key);
    }

    // The contacts a broadcast will actually send to
    static async findValidForBroadcast(listId: number) {
        return prisma.contact.findMany({
            where: { listId, isValid: true },
            select: { id: true, phoneNumber: true, customFields: true },
            orderBy: { id: "asc" },
        });
    }

    static async countInvalid(listId: number) {
        return prisma.contact.count({ where: { listId, isValid: false } });
    }
}