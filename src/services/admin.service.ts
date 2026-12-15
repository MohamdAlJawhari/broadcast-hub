import { AdminRepository } from "@/repository/admin-user.repository";
import NotFoundException from "@/exceptions/not_found";
import ConflictException from "@/exceptions/conflict-exception";
import type { UserRole, UserStatus } from "@/generated/prisma/client";

// The YAML's "Allowed transitions", as data
const TRANSITIONS: Record<UserStatus, UserStatus[]> = {
    PENDING: ["APPROVED", "REJECTED"],
    APPROVED: ["BLOCKED"],
    REJECTED: ["APPROVED"],
    BLOCKED: ["APPROVED"],
};

export class AdminService {
    static async list(page: number, limit: number, status?: UserStatus, q?: string) {
        return AdminRepository.findMany(page, limit, status, q);
    }

    static async get(userId: string) {
        const user = await AdminRepository.findById(userId);
        if (!user) throw new NotFoundException("User not found");
        return user;
    }

    static async changeStatus(userId: string, newStatus: UserStatus) {
        const user = await this.get(userId);

        if (!TRANSITIONS[user.status].includes(newStatus)) {
            throw new ConflictException(`Cannot change status from ${user.status} to ${newStatus}`);
        }
        if (newStatus === "BLOCKED") await this.ensureNotLastAdmin(user);

        // TODO: when BLOCKED or REJECTED, stop their running broadcast and disconnect WhatsApp
        return AdminRepository.update(userId, { status: newStatus });
    }

    static async changeRole(userId: string, newRole: UserRole) {
        const user = await this.get(userId);
        if (user.role === newRole) return user; // nothing to change
        if (newRole === "USER") await this.ensureNotLastAdmin(user);
        return AdminRepository.update(userId, { role: newRole });
    }

    static async delete(userId: string) {
        const user = await this.get(userId);
        await this.ensureNotLastAdmin(user);
        await AdminRepository.delete(userId);
    }

    // 409 if removing this user's admin power would leave no active admin
    private static async ensureNotLastAdmin(user: { role: UserRole; status: UserStatus }) {
        if (user.role !== "ADMIN" || user.status !== "APPROVED") return;
        if ((await AdminRepository.countActiveAdmins()) <= 1) {
            throw new ConflictException("Cannot remove the last active admin");
        }
    }
}