import "dotenv/config"
import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

const raw = process.env.CREDENTIALS_KEY;
if (!raw || raw.length !== 64) throw new Error("CREDENTIALS_KEY must be 64 hex characters (32 bytes)");
const KEY = Buffer.from(raw, "hex");

// Output: "iv:tag:data", all base64. A new random iv every time.
export function encrypt(text: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", KEY, iv);
    const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [iv, tag, data].map((b) => b.toString("base64")).join(":");
}

export function decrypt(payload: string): string {
    const [iv, tag, data] = payload.split(":").map((p) => Buffer.from(p, "base64"));
    const decipher = createDecipheriv("aes-256-gcm", KEY, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}