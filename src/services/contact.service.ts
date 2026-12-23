import NotFoundException from "@/exceptions/not_found";
import { ContactRepository } from "@/repository/contact.repository";
import { AddContactsInput, ContactInput } from "@/types/contact-list";
import { ContactListService } from "@/services/contact-list.service";
import { Prisma } from "@/generated/prisma/client";
import { SafeUser } from "@/types/user";
import UniqueException from "@/exceptions/unique-exception";
import { normalizePhone } from "@/lib/phone";
import { cleanHeader, readSpreadsheet } from "@/lib/spreadsheet";
import BadRequestException from "@/exceptions/bad-request-exception";
import logger from "@/lib/logger";

export class ContactService {
    static async list(listId: number, userId: string, page: number, limit: number, isValid?: boolean, q?: string) {
        await ContactListService.get(listId, userId); // 404 if the list isn't theirs
        return ContactRepository.findManyByList(listId, page, limit, isValid, q);
    }

    static async get(contactId: number, listId: number, userId: string) {
        await ContactListService.get(listId, userId);
        const contact = await ContactRepository.findById(contactId, listId);
        if (!contact) throw new NotFoundException("Contact not found");
        return contact;
    }

    // Shared by add (JSON) and import (file)
    private static async saveContacts(
        listId: number,
        countryCode: string,
        contacts: { phone_number: string; custom_fields?: Record<string, unknown> | null }[]
    ) {
        // 1. Prepare every row: normalize the phone, decide validity
        const rows = contacts.map((c) => {
            const phone = normalizePhone(c.phone_number, countryCode);
            return {
                listId,
                phoneNumber: phone.number,
                isValid: phone.isValid,
                customFields: (c.custom_fields ?? undefined) as Prisma.InputJsonValue | undefined,
            };
        });

        // 2. Save them all at once; duplicates are skipped by the database
        const inserted = await ContactRepository.createMany(rows);

        // 3. Build the summary from the YAML's ImportResult
        const invalid = rows.filter((r) => !r.isValid);
        const fields = new Set<string>();
        contacts.forEach((c) => Object.keys(c.custom_fields ?? {}).forEach((k) => fields.add(k)));

        return {
            total_rows: rows.length,
            imported_valid: rows.length - invalid.length, // TODO: counts attempted rows, not exact when duplicates are skipped
            imported_invalid: invalid.length,
            duplicates_skipped: rows.length - inserted,
            detected_fields: [...fields],
            invalid_samples: invalid.slice(0, 5).map((r) => r.phoneNumber),
        };
    }

    static async add(listId: number, user: SafeUser, input: AddContactsInput) {
        await ContactListService.get(listId, user.id);
        const summary = await this.saveContacts(listId, user.defaultCountryCode, input.contacts);
        logger.info("contacts added", {
            userId: user.id,
            listId,
            total: summary.total_rows,
            invalid: summary.imported_invalid,
            duplicates: summary.duplicates_skipped,
        });
        return summary;
    }

    static async importFile(listId: number, user: SafeUser, file: File, phoneColumn?: string, countryCode?: string) {
        await ContactListService.get(listId, user.id);   // ownership, like always
        const rows = await readSpreadsheet(file);         // file → plain rows
        // pick the phone column, turn each row into { phone_number, custom_fields }
        if (rows.length === 0) throw new BadRequestException("The file has no rows");

        const headers = Object.keys(rows[0]);
        const phoneKey = phoneColumn
            ? cleanHeader(phoneColumn)
            : headers.find((h) => ["phone", "phone_number", "mobile", "number"].includes(h));
        if (!phoneKey || !headers.includes(phoneKey)) {
            logger.warn("contact import refused: phone column not found", { userId: user.id, listId, phoneColumn, headers });
            throw new BadRequestException("Phone column not found");
        }

        const contacts = rows.map((row) => {
            const { [phoneKey]: phone, ...rest } = row;
            return { phone_number: phone ?? "", custom_fields: rest };
        }).filter((c) => c.phone_number !== "");
        const summary = await this.saveContacts(listId, countryCode ?? user.defaultCountryCode, contacts);
        logger.info("contacts imported from file", {
            userId: user.id,
            listId,
            fileName: file.name,
            fileRows: rows.length,
            emptyPhoneRows: rows.length - contacts.length,
            total: summary.total_rows,
            invalid: summary.imported_invalid,
            duplicates: summary.duplicates_skipped,
        });
        return summary;
    }

    static async update(contactId: number, listId: number, user: SafeUser, input: ContactInput) {
        await this.get(contactId, listId, user.id);
        const phone = normalizePhone(input.phone_number, user.defaultCountryCode);
        try {
            return await ContactRepository.update(contactId, listId, {
                phoneNumber: phone.number,
                isValid: phone.isValid,
                customFields: input.custom_fields ?? undefined,
            });
        } catch (err) {
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
                throw new UniqueException("This phone number is already in the list");
            }
            throw err;
        }
    }

    static async delete(contactId: number, listId: number, userId: string) {
        await this.get(contactId, listId, userId);
        return ContactRepository.delete(contactId, listId);
    }

    static async deleteByValidity(listId: number, userId: string, isValid: boolean) {
        await ContactListService.get(listId, userId);
        const deleted = await ContactRepository.deleteManyByValidity(listId, isValid);
        logger.info("contacts bulk deleted", { userId, listId, isValid, deleted });
        return { deleted };
    }

    static async getFieldKeys(listId: number, userId: string): Promise<string[]> {
        await ContactListService.get(listId, userId);
        return ContactRepository.findFieldKeys(listId);
    }
}