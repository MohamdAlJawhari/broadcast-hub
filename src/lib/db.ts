import { PrismaClient } from "../../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import logger from "@/lib/logger";

function createClient() {
    const client = new PrismaClient({
        adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
        // Send Prisma's own warnings/errors to our logger instead of losing them
        log: [
            { emit: "event", level: "warn" },
            { emit: "event", level: "error" },
        ],
    });
    client.$on("warn", (e) => logger.warn("prisma warning", { message: e.message, target: e.target }));
    client.$on("error", (e) => logger.error("prisma error", { message: e.message, target: e.target }));
    return client;
}

type Client = ReturnType<typeof createClient>;
const globalForPrisma = global as unknown as { prisma?: Client };

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma
