import { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { UserRepository } from "@/repository/user.repository"
import UnauthorizedException from "@/exceptions/unauthorized-exception";
import ForbiddenException from "@/exceptions/forbidden-exception";
import type { SafeUser } from "@/types/user";
import { secret } from "@/lib/jwt"

export async function requireUser(req: NextRequest): Promise<SafeUser> {
    // Check for the Authorization header and validate the JWT token
    const header = req.headers.get("authorization");
    if (!header?.startsWith("Bearer ")) {
        throw new UnauthorizedException("Missing token");
    }

    let userId: string | undefined;
    let tokenVersion: unknown;

    // Verify the JWT token and extract the user ID
    try {
        const { payload } = await jwtVerify(header.slice(7), secret);
        if (payload.typ !== "access") throw new UnauthorizedException("Invalid token");
        userId = payload.sub;
        tokenVersion = payload.ver;
    } catch {
        throw new UnauthorizedException("Invalid or expired token");
    }
    if (!userId) throw new UnauthorizedException("Invalid token");

    // Fetch the user from the database and check their status
    const user = await UserRepository.findById(userId);
    if (!user) throw new UnauthorizedException("User not found");
    if (tokenVersion !== user.tokenVersion) throw new UnauthorizedException("Invalid or expired token");
    if (user.status !== "APPROVED") {
        throw new ForbiddenException(`Account is ${user.status.toLowerCase()}`);
    }

    // Return the user without the password hash
    const { passwordHash, tokenVersion: _v, ...safeUser } = user;
    return safeUser;
}

export async function requireAdmin(req: NextRequest): Promise<SafeUser> {
    const user = await requireUser(req);
    if (user.role !== "ADMIN") throw new ForbiddenException("Admins only");
    return user;
}

// This function is similar to requireUser but is specifically for stream events. It checks for a stream token in the query parameters instead of the Authorization header.
export async function requireStreamUser(req: NextRequest): Promise<SafeUser> {
    const token = req.nextUrl.searchParams.get("stream_token");
    if (!token) throw new UnauthorizedException("Missing stream token");

    let payload;
    try {
        ({ payload } = await jwtVerify(token, secret));
    } catch {
        throw new UnauthorizedException("Invalid or expired stream token");
    }
    if (payload.typ !== "stream" || !payload.sub) throw new UnauthorizedException("Invalid stream token");

    const user = await UserRepository.findById(payload.sub);
    if (!user) throw new UnauthorizedException("User not found");
    if (user.status !== "APPROVED") throw new ForbiddenException(`Account is ${user.status.toLowerCase()}`);

    const { passwordHash, tokenVersion: _v, ...safeUser } = user;
    return safeUser;
}