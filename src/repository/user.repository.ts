import prisma from "@/lib/db";
import { Prisma, type User } from "@/generated/prisma/client";
import UniqueException from "@/exceptions/unique-exception";
import type { SafeUser } from "@/types/user";

const hideHash = { passwordHash: true, tokenVersion: true } as const;

export class UserRepository {
    // Returns the FULL user (with hash) because login needs it. Never send this to the client.
    static async findByEmail(email: string): Promise<User | null> {
        return prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    }

    // Full user too, because change-password needs the current hash.
    static async findById(id: string): Promise<User | null> {
        return prisma.user.findUnique({ where: { id } });
    }

    static async create(data: Prisma.UserCreateInput): Promise<SafeUser> {
        try {
            return await prisma.user.create({ data, omit: hideHash });
        } catch (err) {
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
                throw new UniqueException("Email is already registered");
            }
            throw err;
        }
    }

    static async update(id: string, data: Prisma.UserUpdateInput): Promise<SafeUser> {
        return prisma.user.update({ where: { id }, data, omit: hideHash });
    }
}