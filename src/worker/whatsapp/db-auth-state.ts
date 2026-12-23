import { initAuthCreds, BufferJSON, proto, type AuthenticationCreds, type AuthenticationState } from "baileys";
import { encrypt, decrypt } from "@/lib/crypto";
import { WhatsappSessionRepository } from "@/repository/whatsapp-session.repository";
import { WhatsappAuthKeyRepository } from "@/repository/whatsapp-auth-key.repository";
import logger from "@/lib/logger";

// Baileys data contains binary Buffers; BufferJSON lets them survive JSON.stringify
const pack = (value: unknown) => encrypt(JSON.stringify(value, BufferJSON.replacer));
// Decrypt failures (e.g. the encryption key changed) get logged with what was being read
const unpack = (text: string, context: Record<string, unknown>) => {
    try {
        return JSON.parse(decrypt(text), BufferJSON.reviver);
    } catch (err) {
        logger.error("could not decrypt stored whatsapp auth data", { ...context, err });
        throw err;
    }
};

export async function useDbAuthState(userId: string): Promise<{
    state: AuthenticationState;
    saveCreds: () => Promise<void>;
}> {
    // Saved login, or a brand-new identity (which will need a QR scan)
    const saved = await WhatsappSessionRepository.findCredentials(userId);
    const creds: AuthenticationCreds = saved ? unpack(saved, { userId, what: "creds" }) : initAuthCreds();

    return {
        state: {
            creds,
            keys: {
                // Baileys asks: "give me these keys of this type"
                get: async (type, ids) => {
                    const rows = await WhatsappAuthKeyRepository.find(userId, type, ids);
                    const result: Record<string, any> = {};
                    for (const row of rows) {
                        let value = unpack(row.value, { userId, what: "key", type, keyId: row.keyId });
                        if (type === "app-state-sync-key" && value) {
                            value = proto.Message.AppStateSyncKeyData.fromObject(value);
                        }
                        result[row.keyId] = value;
                    }
                    return result;
                },
                // Baileys says: "save these keys"; a null value means "delete it"
                set: async (data: Record<string, Record<string, unknown>>) => {
                    const upserts: { type: string; keyId: string; value: string }[] = [];
                    const deletes: { type: string; keyId: string }[] = [];
                    for (const [type, entries] of Object.entries(data)) {
                        for (const [keyId, value] of Object.entries(entries ?? {})) {
                            if (value) upserts.push({ type, keyId, value: pack(value) });
                            else deletes.push({ type, keyId });
                        }
                    }
                    await WhatsappAuthKeyRepository.write(userId, upserts, deletes);
                },
            },
        },
        // Baileys fires "creds.update"; the session manager calls this then
        saveCreds: async () => {
            await WhatsappSessionRepository.saveCredentials(userId, pack(creds));
        },
    };
}