import { z } from "zod";

export const RegisterSchema = z.object({
    user_name: z.string().min(3),
    email: z.email(),
    phone: z.string().min(6),
    password: z.string().min(8).max(72),
    default_country_code: z.string().regex(/^\+[1-9]\d{0,2}$/, "Invalid country code").default("+961"),
});

export const LoginSchema = z.object({
    email: z.email(),
    password: z.string(),
});

export const ProfileUpdateSchema = z.object({
    user_name: z.string().min(3).optional(),
    phone: z.string().min(6).optional(),
    default_country_code: z.string().regex(/^\+[1-9]\d{0,2}$/, "Invalid country code").optional(),
});

export const ChangePasswordSchema = z.object({
    current_password: z.string().max(72),
    new_password: z.string().min(8).max(72),
});

export type Register = z.infer<typeof RegisterSchema> // = { user_name: string; email: string; phone: string; password: string; default_country_code: string }

export type Login = z.infer<typeof LoginSchema> // = { email: string; password: string }

export type ProfileUpdate = z.infer<typeof ProfileUpdateSchema> // = { user_name?: string; phone?: string; default_country_code?: string }

export type ChangePassword = z.infer<typeof ChangePasswordSchema> // = { current_password: string; new_password: string }
