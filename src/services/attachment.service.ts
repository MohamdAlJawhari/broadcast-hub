import { randomUUID } from "crypto";
import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import { AttachmentRepository } from "@/repository/attachment.repository";
import type { SafeUser } from "@/types/user";
import type { AttachmentResponse } from "@/types/attachment";
import { checkAttachment } from "@/lib/attachment-rules";
import logger from "@/lib/logger";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? "storage/uploads";

export class AttachmentService {
    static async upload(user: SafeUser, file: File): Promise<AttachmentResponse> {
        // 1. Read once, check the content
        const bytes = new Uint8Array(await file.arrayBuffer());
        const checked = await checkAttachment(file.name, bytes);

        // 2. Save under a random name
        const storagePath = path.posix.join(user.id, `${randomUUID()}${checked.ext}`);
        const fullPath = path.join(UPLOAD_DIR, storagePath);
        await mkdir(path.dirname(fullPath), { recursive: true });
        await writeFile(fullPath, bytes);

        // 3. Save the row; if that fails, remove the file so nothing is left orphaned
        try {
            const attachment = await AttachmentRepository.create({
                userId: user.id,
                originalName: file.name,
                attachmentType: checked.mime,
                sizeBytes: BigInt(file.size),
                storagePath,
            });
            logger.info("attachment uploaded", {
                userId: user.id,
                attachmentId: attachment.id,
                type: checked.mime,
                sizeBytes: file.size,
            });
            return {
                id: attachment.id,
                attachment_type: attachment.attachmentType,
                original_name: attachment.originalName,
                size_bytes: Number(attachment.sizeBytes), // BigInt can't go into JSON
            };
        } catch (err) {
            // If the database insert fails, the file would be left on disk with no row pointing to it. This deletes it.
            logger.error("attachment row insert failed, removing the saved file", { userId: user.id, storagePath, err });
            await unlink(fullPath).catch((unlinkErr) =>
                logger.error("could not remove orphaned attachment file", { userId: user.id, storagePath, err: unlinkErr })
            );
            throw err;
        }
    }
}