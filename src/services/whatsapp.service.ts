import ConflictException from "@/exceptions/conflict-exception";
import NotFoundException from "@/exceptions/not_found";
import { WhatsappSessionRepository } from "@/repository/whatsapp-session.repository";
import { BroadcastService } from "@/services/broadcast.service"
import logger from "@/lib/logger";

export class WhatsappService {
    static async getSession(userId: string) {
        const s = await WhatsappSessionRepository.findByUser(userId);
        return { state: s?.state ?? "DISCONNECTED", updated_at: s?.updatedAt ?? null };
    }

    static async connect(userId: string) {
        const s = await WhatsappSessionRepository.findByUser(userId);
        if (s?.logoutRequested) throw new ConflictException("Logout in progress, try again in a few seconds");
        if (s?.state === "CONNECTED" || s?.state === "CONNECTING") {
            throw new ConflictException("Already connected or connecting");
        }
        await WhatsappSessionRepository.clearQr(userId);
        await WhatsappSessionRepository.setState(userId, "CONNECTING");
        logger.info("whatsapp connect requested", { userId, was: s?.state ?? "NONE" });
        return this.getSession(userId);
    }

    static async getQr(userId: string) {
        const s = await WhatsappSessionRepository.findByUser(userId);
        if (!s?.qr || !s.qrExpiresAt || s.qrExpiresAt < new Date()) {
            throw new NotFoundException("No QR code available");
        }
        return { qr: s.qr, expires_at: s.qrExpiresAt };
    }

    static async disconnect(userId: string) {
        await WhatsappSessionRepository.setState(userId, "DISCONNECTED");
        await WhatsappSessionRepository.clearQr(userId);
        await BroadcastService.pauseActiveFor(userId, "whatsapp_disconnected");
        logger.info("whatsapp disconnect requested", { userId });
        return this.getSession(userId);
    }

    static async logout(userId: string) {
        await BroadcastService.stopActiveFor(userId);
        await WhatsappSessionRepository.requestLogout(userId); // logoutRequested = true, state DISCONNECTED, qr cleared
        logger.info("whatsapp logout requested", { userId });
    }

    // returns the current state of the WhatsApp session, along with the QR code and its expiration time if available. 
    static async snapshot(userId: string) {
        const s = await WhatsappSessionRepository.findByUser(userId);
        const valid = !!s?.qr && !!s.qrExpiresAt && s.qrExpiresAt > new Date(); // It checks if the QR code is valid (i.e., it exists and has not expired) before returning it. 
        return {    // If the QR code is invalid or not present, it returns null for both the QR code and its expiration time.
            state: s?.state ?? "DISCONNECTED",
            qr: valid ? s!.qr : null,
            expires_at: valid ? s!.qrExpiresAt : null,
        };
    }
}