import { z } from "zod";

export const ContactListInputSchema  = z.object({
    name: z.string().min(1),
    description: z.string().nullable().optional(),
});

export const ContactInputSchema  = z.object({
    phone_number: z.string().min(3),
    custom_fields: z.record(z.string(), z.any()).nullable().optional(),
});

export const AddContactsSchema = z.object({
    contacts: z.array(ContactInputSchema).min(1).max(1000),
});

export type ContactListInput  = z.infer<typeof ContactListInputSchema > // = { name: string; description?: string | undefined }

export type ContactInput  = z.infer<typeof ContactInputSchema > // = { phone_number: string; custom_fields?: { [key: string]: unknown } | undefined }

export type AddContactsInput  = z.infer<typeof AddContactsSchema> // = { contacts: Contact[] }