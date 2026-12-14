import path from "path";
import { fileTypeFromBuffer } from "file-type";
import BadRequestException from "@/exceptions/bad-request-exception";
import PayloadTooLargeException from "@/exceptions/payload-too-large-exception";

export type AttachmentKind = "image" | "video" | "audio" | "document";

const MB = 1024 * 1024;

export const LIMITS: Record<AttachmentKind, number> = {
    image: 16 * MB,
    video: 100 * MB,
    audio: 16 * MB,
    document: 100 * MB,
};

type Rule = {
    mime: string;          // the type we store and send to WhatsApp
    kind: AttachmentKind;  // which WhatsApp message type it becomes
    detected: string[] | null; // what file-type may report; null = plain text (no signature)
};

const RULES: Record<string, Rule> = {
    // images
    ".jpg": { mime: "image/jpeg", kind: "image", detected: ["jpg"] },
    ".jpeg": { mime: "image/jpeg", kind: "image", detected: ["jpg"] },
    ".jfif": { mime: "image/jpeg", kind: "image", detected: ["jpg"] },
    ".png": { mime: "image/png", kind: "image", detected: ["png"] },
    ".webp": { mime: "image/webp", kind: "image", detected: ["webp"] },
    // video
    ".mp4": { mime: "video/mp4", kind: "video", detected: ["mp4", "m4v"] },
    ".3gp": { mime: "video/3gpp", kind: "video", detected: ["3gp", "mp4"] },
    // audio
    ".mp3": { mime: "audio/mpeg", kind: "audio", detected: ["mp3"] },
    ".ogg": { mime: "audio/ogg", kind: "audio", detected: ["ogg", "oga", "opus"] },
    ".m4a": { mime: "audio/mp4", kind: "audio", detected: ["m4a", "mp4"] },
    // documents
    ".pdf": { mime: "application/pdf", kind: "document", detected: ["pdf"] },
    ".doc": { mime: "application/msword", kind: "document", detected: ["cfb"] },
    ".xls": { mime: "application/vnd.ms-excel", kind: "document", detected: ["cfb"] },
    ".ppt": { mime: "application/vnd.ms-powerpoint", kind: "document", detected: ["cfb"] },
    ".docx": { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", kind: "document", detected: ["docx", "zip"] },
    ".xlsx": { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", kind: "document", detected: ["xlsx", "zip"] },
    ".pptx": { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", kind: "document", detected: ["pptx", "zip"] },
    ".zip": { mime: "application/zip", kind: "document", detected: ["zip"] },
    ".csv": { mime: "text/csv", kind: "document", detected: null },
    ".txt": { mime: "text/plain", kind: "document", detected: null },
};

export type CheckedAttachment = { ext: string; mime: string; kind: AttachmentKind };

// Throws 400/413 if the file isn't allowed; otherwise returns what we should store.
export async function checkAttachment(fileName: string, bytes: Uint8Array): Promise<CheckedAttachment> {
    const ext = path.extname(fileName).toLowerCase();
    const rule = RULES[ext];
    if (!rule) throw new BadRequestException(`File type ${ext || "unknown"} is not supported`);

    if (bytes.length === 0) throw new BadRequestException("The file is empty");
    if (bytes.length > LIMITS[rule.kind]) {
        throw new PayloadTooLargeException(`${rule.kind} files can be at most ${LIMITS[rule.kind] / MB} MB`);
    }

    // Compare the real content with what the extension claims
    const detected = await fileTypeFromBuffer(bytes);
    const ok = rule.detected === null
        ? detected === undefined                         // text: must have no binary signature
        : detected !== undefined && rule.detected.includes(detected.ext);
    if (!ok) throw new BadRequestException("The file content does not match its extension");

    return { ext, mime: rule.mime, kind: rule.kind };
}