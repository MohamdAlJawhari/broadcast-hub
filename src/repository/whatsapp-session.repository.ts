import { ConnectionState } from "@/generated/prisma/enums";
import prisma from "@/lib/db";

export class WhatsappSessionRepository {
    static async findByUser(userId: string) {
        return prisma.whatsappSession.findUnique({ where: { userId } });
    }

    static async setState(userId: string, state: ConnectionState) {
        return prisma.whatsappSession.upsert({
            where: { userId },
            update: { state },
            create: { userId, state },
        });
    }

    static async saveQr(userId: string, qr: string, expiresAt: Date) {
        return prisma.whatsappSession.upsert({
            where: { userId },
            update: { qr, qrExpiresAt: expiresAt },
            create: { userId, state: "CONNECTING", qr, qrExpiresAt: expiresAt },
        });
    }

    static async clearQr(userId: string) {
        return prisma.whatsappSession.updateMany({ where: { userId }, data: { qr: null, qrExpiresAt: null } });
    }

    static async saveCredentials(userId: string, encrypted: string) {
        return prisma.whatsappSession.upsert({
            where: { userId },
            update: { credentialsEncrypted: encrypted },
            create: { userId, state: "CONNECTING", credentialsEncrypted: encrypted },
        });
    }

    static async findCredentials(userId: string) {
        const row = await prisma.whatsappSession.findUnique({ where: { userId }, select: { credentialsEncrypted: true } });
        return row?.credentialsEncrypted ?? null;
    }

    static async deleteByUser(userId: string) {
        return prisma.whatsappSession.deleteMany({ where: { userId } });
    }

    // For the worker's tick: never load the credentials of every user at once
    static async findAll() {
        return prisma.whatsappSession.findMany({
            select: { userId: true, state: true, logoutRequested: true },
        });
    }
    
    static async clearCredentials(userId: string) {
        return prisma.whatsappSession.updateMany({ where: { userId }, data: { credentialsEncrypted: null } });
    }

    static async requestLogout(userId: string) {
        return prisma.whatsappSession.updateMany({
            where: { userId },
            data: { logoutRequested: true, state: "DISCONNECTED", qr: null, qrExpiresAt: null },
        });
    }
}