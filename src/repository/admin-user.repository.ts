import prisma from "@/lib/db";
import { Prisma, type UserStatus } from "@/generated/prisma/client";

const hideHash = { passwordHash: true, tokenVersion: true } as const;

// Everything the YAML's AdminUser shows besides the user itself
const adminDetails = {
    whatsappSession: { select: { state: true } },
    _count: { select: { contactLists: true, broadcasts: true } },
    broadcasts: { where: { status: "RUNNING" as const }, select: { id: true }, take: 1 },
} satisfies Prisma.UserInclude;

export class AdminRepository {
    static async findMany(page: number, limit: number, status?: UserStatus, q?: string) {
        const where: Prisma.UserWhereInput = {
            ...(status && { status }),
            ...(q && {
                OR: [
                    { userName: { contains: q, mode: "insensitive" } },
                    { email: { contains: q, mode: "insensitive" } },
                    { phone: { contains: q } },
                ],
            }),
        };
        const [users, total] = await prisma.$transaction([
            prisma.user.findMany({
                where, omit: hideHash, include: adminDetails,
                orderBy: { createdAt: "desc" }, skip: (page - 1) * limit, take: limit,
            }),
            prisma.user.count({ where }),
        ]);
        return { users, total };
    }

    static async findById(id: string) {
        return prisma.user.findUnique({ where: { id }, omit: hideHash, include: adminDetails });
    }

    // Admins who can actually act: approved ones
    static async countActiveAdmins() {
        return prisma.user.count({ where: { role: "ADMIN", status: "APPROVED" } });
    }

    static async update(id: string, data: Prisma.UserUpdateInput) {
        return prisma.user.update({ where: { id }, data, omit: hideHash, include: adminDetails });
    }

    static async delete(id: string) {
        await prisma.user.delete({ where: { id } });
    }
}