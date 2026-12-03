import bcrypt from "bcryptjs";
import { UserRepository } from "@/repository/user.repository";

import type { Register } from "@/types/auth";
import type { SafeUser } from "@/types/user";

import { SignJWT } from "jose";
import UnauthorizedException from "@/exceptions/unauthorized-exception";
import ForbiddenException from "@/exceptions/forbidden-exception";
import type { Login } from "@/types/auth";

import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { AppException } from "@/exceptions/app-exception";

const secret = new TextEncoder().encode(process.env.JWT_SECRET);
const EXPIRES_IN = 60 * 60 * 24; // 1 day, in seconds

export class AuthService {
    static async register(input: Register): Promise<SafeUser> {
        const parsed = parsePhoneNumberFromString(input.phone, {
            defaultCallingCode: input.default_country_code.replace("+", ""),
        });
        if (!parsed || !parsed.isValid()) {
            throw new AppException("Invalid phone number", 400, "invalid_phone");
        }

        const passwordHash = await bcrypt.hash(input.password, 10);

        return UserRepository.create({
            userName: input.user_name,
            email: input.email.toLowerCase(),
            phone: parsed.number,
            passwordHash,
            defaultCountryCode: input.default_country_code,
        });
    }

    static async login(input: Login) {
        const user = await UserRepository.findByEmail(input.email);
        const ok = user && (await bcrypt.compare(input.password, user.passwordHash));
        if (!user || !ok) throw new UnauthorizedException("Invalid email or password");

        if (user.status !== "APPROVED") {
            throw new ForbiddenException(`Account is ${user.status.toLowerCase()}`);
        }

        const access_token = await new SignJWT({ role: user.role })
            .setProtectedHeader({ alg: "HS256" })
            .setSubject(user.id)
            .setExpirationTime(`${EXPIRES_IN}s`)
            .sign(secret);

        const { passwordHash, ...safeUser } = user;
        return { access_token, token_type: "Bearer", expires_in: EXPIRES_IN, user: safeUser };
    }
}