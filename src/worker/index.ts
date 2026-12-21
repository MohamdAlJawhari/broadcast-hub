import { syncSessions, stopAllSessions } from "./whatsapp/session-manager";
import "dotenv/config";
import logger from "@/lib/logger";
import prisma from "@/lib/db";

const TICK_MS = 3000;
let busy = false;

async function tick() {
    if (busy) return; // previous tick still running
    busy = true;
    try {
        logger.debug("tick");
        // later: await syncSessions(); await syncBroadcasts();
        await syncSessions();
    } catch (err) {
        logger.error("tick failed", { err });
    } finally {
        busy = false;
    }
}

const interval = setInterval(tick, TICK_MS);
logger.info("worker started", { tickMs: TICK_MS });

async function stopWorker(signal: string) {
    logger.info("worker stopping", { signal });
    clearInterval(interval);
    stopAllSessions();
    await prisma.$disconnect();
    process.exit(0);
}

process.on("SIGINT", () => stopWorker("SIGINT"));
process.on("SIGTERM", () => stopWorker("SIGTERM"));
