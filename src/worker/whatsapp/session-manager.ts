import makeWASocket, {
    DisconnectReason,
    fetchLatestBaileysVersion,
    makeCacheableSignalKeyStore,
    type WASocket,
} from "baileys";
import pino from "pino";
import qrcode from "qrcode-terminal";
import logger from "@/lib/logger";
import { useDbAuthState } from "./db-auth-state";
import { WhatsappSessionRepository } from "@/repository/whatsapp-session.repository";
import { WhatsappAuthKeyRepository } from "@/repository/whatsapp-auth-key.repository";

const baileysLogger = pino({ level: "warn" }); // Baileys' own logs: warnings only
const QR_TTL_MS = 60_000;
const RETRY_DELAY_MS = 10_000;
const ACTIVE = new Set(["CONNECTING", "CONNECTED", "CONNECTION_ISSUE"]);

const sockets = new Map<string, WASocket>(); // userId -> open socket
const stopping = new Set<string>();          // closed on purpose, so don't react to the close
const retryAt = new Map<string, number>();   // userId -> earliest time to try again

// Called by the worker on every tick
export async function syncSessions() {
    const rows = await WhatsappSessionRepository.findAll();

    // 1. Finish logout requests first
    for (const row of rows) {
        if (row.logoutRequested) await finishLogout(row.userId);
    }

    // 2. Normal sync for everyone else
    const active = rows.filter((r) => !r.logoutRequested);
    const inDb = new Set(active.map((r) => r.userId));

    for (const row of active) {
        const wants = ACTIVE.has(row.state);
        const has = sockets.has(row.userId);
        if (wants && !has && Date.now() >= (retryAt.get(row.userId) ?? 0)) {
            await startSession(row.userId, row.state);
        }
        if (!wants && has) {
            logger.info("stopping session: db state no longer active", { userId: row.userId, state: row.state });
            await stopSession(row.userId);
        }
    }

    // 3. Row gone completely (e.g. an admin deleted the user) -> unlink if a socket is open
    for (const userId of [...sockets.keys()]) {
        if (!inDb.has(userId)) {
            logger.info("stopping session: session row is gone, unlinking", { userId });
            await stopSession(userId, { logout: true });
        }
    }
}

async function finishLogout(userId: string) {
    logger.info("finishing logout request", { userId, hasSocket: sockets.has(userId) });
    let unlinked = false;
    if (sockets.has(userId)) unlinked = await stopSession(userId, { logout: true });
    if (!unlinked && (await WhatsappSessionRepository.findCredentials(userId))) {
        await unlinkWithSavedCreds(userId);
    }
    await WhatsappAuthKeyRepository.deleteAll(userId);
    await WhatsappSessionRepository.deleteByUser(userId);
    logger.info("logged out and wiped", { userId });
}

async function unlinkWithSavedCreds(userId: string): Promise<void> {
    const log = logger.child({ userId });
    const { state } = await useDbAuthState(userId);
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
        version,
        auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, baileysLogger) },
        logger: baileysLogger,
        markOnlineOnConnect: false,
        syncFullHistory: false,
        shouldIgnoreJid: (jid) => jid === "status@broadcast",
    });

    await new Promise<void>((resolve) => {
        // Give up after 20 s: the user asked to log out, so we wipe anyway
        const timer = setTimeout(() => {
            log.warn("unlink timed out, wiping anyway");
            sock.end(undefined);
            resolve();
        }, 20_000);

        sock.ev.on("connection.update", async (u) => {
            if (u.qr) {
                // WhatsApp wants a new QR = the saved login no longer works, nothing to unlink
                log.info("saved login no longer valid, nothing to unlink");
                clearTimeout(timer);
                sock.end(undefined);
                resolve();
            }
            if (u.connection === "open") {
                clearTimeout(timer);
                try {
                    await sock.logout();
                    log.info("device unlinked from phone");
                } catch (err) {
                    log.warn("unlink with saved creds failed, wiping anyway", { err });
                    sock.end(undefined);
                }
                resolve();
            }
            if (u.connection === "close") {
                const code = (u.lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
                log.info("connection closed before unlink", { code });
                clearTimeout(timer);
                resolve();
            }
        });
    });
}

async function startSession(userId: string, dbState: string) {
    const log = logger.child({ userId });

    // "Connected" with no saved login can't reconnect: only a new connect (QR) can fix it
    const saved = await WhatsappSessionRepository.findCredentials(userId);
    if (!saved && dbState !== "CONNECTING") {
        await WhatsappSessionRepository.setState(userId, "DISCONNECTED");
        log.warn("no saved credentials, marked disconnected", { was: dbState });
        return;
    }

    const { state, saveCreds } = await useDbAuthState(userId);
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
        version,
        auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, baileysLogger) },
        logger: baileysLogger,
        markOnlineOnConnect: false, // don't show "online" on the user's account
        syncFullHistory: false,     // we only send, we don't need their chat history
    });
    sockets.set(userId, sock);
    log.info("session starting");

    sock.ev.on("creds.update", async () => {
        try {
            await saveCreds();
        } catch (err) {
            // Losing a creds update can break the saved login, so this one matters
            log.error("saving credentials failed", { err });
        }
    });

    sock.ev.on("connection.update", async (update) => {
        try {
            if (update.qr) {
                await WhatsappSessionRepository.saveQr(userId, update.qr, new Date(Date.now() + QR_TTL_MS));
                log.info("qr generated");
                if (process.env.NODE_ENV !== "production") qrcode.generate(update.qr, { small: true });
            }

            if (update.connection === "open") {
                await WhatsappSessionRepository.setState(userId, "CONNECTED");
                await WhatsappSessionRepository.clearQr(userId);
                retryAt.delete(userId);
                log.info("connected");
            }

            if (update.connection === "close") {
                sockets.delete(userId);
                if (stopping.delete(userId)) { log.info("session stopped"); return; }

                const code = (update.lastDisconnect?.error as any)?.output?.statusCode;

                // Normal right after scanning the QR: WhatsApp asks for a fresh connection
                if (code === DisconnectReason.restartRequired) {
                    log.info("restart required, reconnecting on next tick");
                    return;
                }

                // The user unlinked the device from their phone
                if (code === DisconnectReason.loggedOut) {
                    await WhatsappSessionRepository.clearCredentials(userId);
                    await WhatsappAuthKeyRepository.deleteAll(userId);
                    await WhatsappSessionRepository.clearQr(userId);
                    await WhatsappSessionRepository.setState(userId, "DISCONNECTED");
                    log.warn("logged out from the phone, credentials wiped");
                    return;
                }

                // Nobody scanned the QR in time
                if (!state.creds.registered) {
                    await WhatsappSessionRepository.clearQr(userId);
                    await WhatsappSessionRepository.setState(userId, "DISCONNECTED");
                    log.info("qr not scanned in time", { code });
                    return;
                }

                // Anything else: network trouble etc. -> retry after a pause
                await WhatsappSessionRepository.setState(userId, "CONNECTION_ISSUE");
                retryAt.set(userId, Date.now() + RETRY_DELAY_MS);
                log.warn("connection closed, will retry", { code });
            }
        } catch (err) {
            log.error("connection.update failed", { err });
        }
    });
}

export async function stopSession(userId: string, opts: { logout?: boolean } = {}): Promise<boolean> {
    const sock = sockets.get(userId);
    if (!sock) return false;
    stopping.add(userId);
    sockets.delete(userId);

    if (!opts.logout) {
        sock.end(undefined);
        return true;
    }
    try {
        await sock.logout();
        logger.info("device unlinked from phone", { userId });
        return true;
    } catch (err) {
        logger.warn("logout on open socket failed", { userId, err });
        sock.end(undefined);
        return false;
    }
}

// Worker shutdown: close everything but leave the DB as it is, so a restart reconnects
export function stopAllSessions() {
    logger.info("closing all sessions", { count: sockets.size });
    for (const userId of [...sockets.keys()]) stopSession(userId);
}

// Used later by the broadcast sender
export function getSocket(userId: string): WASocket | undefined {
    return sockets.get(userId);
}