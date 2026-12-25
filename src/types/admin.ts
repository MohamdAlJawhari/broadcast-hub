import { z } from "zod";

const upper = () => z.string().trim().toUpperCase();

export const UserStatusQuerySchema = upper().pipe(z.enum(["PENDING", "APPROVED", "REJECTED", "BLOCKED"]));
export const StatusUpdateSchema = z.object({
    status: upper().pipe(z.enum(["APPROVED", "REJECTED", "BLOCKED"])),
});
export const RoleUpdateSchema = z.object({
    role: upper().pipe(z.enum(["USER", "ADMIN"])),
});