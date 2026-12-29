import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { UserRepository } from "@/repository/user.repository";

import type { ChangePassword, Register } from "@/types/auth";
import { validatePhoneNumber } from "@/lib/phone";
import type { SafeUser } from "@/types/user";
import type { Login } from "@/types/auth";

import UnauthorizedException from "@/exceptions/unauthorized-exception";
import ForbiddenException from "@/exceptions/forbidden-exception";
import { AppException } from "@/exceptions/app-exception";

import { getSecret } from "@/lib/jwt"
import logger from "@/lib/logger";

const EXPIRES_IN = 60 * 60 * 24; // 1 day, in seconds
const STREAM_EXPIRES_IN = 60; // seconds

export class AuthService {
    static async register(input: Register): Promise<SafeUser> {
        const phone = validatePhoneNumber({ phone: input.phone, default_country_code: input.default_country_code });

        const passwordHash = await bcrypt.hash(input.password, 10);

        const user = await UserRepository.create({
            userName: input.user_name,
            email: input.email.toLowerCase(),
            phone,
            passwordHash,
            defaultCountryCode: input.default_country_code,
        });
        logger.info("user registered", { userId: user.id });
        return user;
    }

    static async login(input: Login) {
        const user = await UserRepository.findByEmail(input.email);
        const ok = user && (await bcrypt.compare(input.password, user.passwordHash));
        if (!user || !ok) {
            logger.warn("login failed: bad credentials", { email: input.email.toLowerCase(), userId: user?.id });
            throw new UnauthorizedException("Invalid email or password");
        }

        if (user.status !== "APPROVED") {
            logger.warn("login refused: account not approved", { userId: user.id, status: user.status });
            throw new ForbiddenException(`Account is ${user.status.toLowerCase()}`);
        }

        const access_token = await new SignJWT({ role: user.role, typ: "access", ver: user.tokenVersion })
            .setProtectedHeader({ alg: "HS256" })
            .setSubject(user.id)
            .setExpirationTime(`${EXPIRES_IN}s`)
            .sign(getSecret());

        logger.info("user logged in", { userId: user.id });
        const { passwordHash, tokenVersion, ...safeUser } = user;
        return { access_token, token_type: "Bearer", expires_in: EXPIRES_IN, user: safeUser };
    }

    static async changePassword(user: SafeUser, input: ChangePassword): Promise<void> {
        const fullUser = await UserRepository.findById(user.id);
        if (!fullUser || !(await bcrypt.compare(input.current_password, fullUser.passwordHash))) {
            logger.warn("password change failed: wrong current password", { userId: user.id });
            throw new AppException("Current password is incorrect", 400, "invalid_password");
        }
        if (input.current_password === input.new_password) {
            throw new AppException("New password must be different", 400, "same_password");
        }

        const passwordHash = await bcrypt.hash(input.new_password, 10);
        await UserRepository.update(user.id, { passwordHash, tokenVersion: { increment: 1 } });
        logger.info("password changed, other sessions signed out", { userId: user.id });
    }

    static async createStreamToken(user: SafeUser): Promise<{ stream_token: string; expires_in: number }> {
        const streamToken = await new SignJWT({ typ: "stream" })
            .setProtectedHeader({ alg: "HS256" })
            .setSubject(user.id)
            .setExpirationTime(`${STREAM_EXPIRES_IN}s`)
            .sign(getSecret());
        return { stream_token: streamToken, expires_in: STREAM_EXPIRES_IN };
    }
}