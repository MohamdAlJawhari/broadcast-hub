import type { User } from "@/generated/prisma/client";
export type SafeUser = Omit<User, "passwordHash" | "tokenVersion">;