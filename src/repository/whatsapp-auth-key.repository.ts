import prisma from "@/lib/db";

export class WhatsappAuthKeyRepository {
    static async find(userId: string, type: string, ids: string[]) {
        return prisma.whatsappAuthKey.findMany({
            where: { userId, type, keyId: { in: ids } },
        });
    }

    static async write(userId: string, upserts: { type: string; keyId: string; value: string }[], deletes: { type: string; keyId: string }[]) {
        return prisma.$transaction([
            ...upserts.map((u) => prisma.whatsappAuthKey.upsert({
                where: { userId_type_keyId: { userId, type: u.type, keyId: u.keyId } },
                update: { value: u.value },
                create: { ...u, userId },
            })),
            ...deletes.map((d) => prisma.whatsappAuthKey.deleteMany({
                where: { userId, type: d.type, keyId: d.keyId },
            })),
        ]);
    }

    static async deleteAll(userId: string) {
        return prisma.whatsappAuthKey.deleteMany({
            where: { userId },
        });
    }
}