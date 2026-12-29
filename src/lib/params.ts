import NotFoundException from "@/exceptions/not_found";
import BadRequestException from "@/exceptions/bad-request-exception";
import { z } from "zod";

// "/contacts/abc" can't be a real id, so treat it as not found
export function parseId(value: string, label: string): number {
    const id = Number(value);
    if (!Number.isInteger(id) || id < 1) throw new NotFoundException(`${label} not found`);
    return id;
}

// Query strings are text: "true" / "false" -> boolean, missing -> undefined
export function parseBool(value: string | null, name: string): boolean | undefined {
    if (value === null) return undefined;
    if (value === "true") return true;
    if (value === "false") return false;
    throw new BadRequestException(`${name} must be true or false`);
}

export function parseUuid(value: string, label: string): string {
    if (!z.uuid().safeParse(value).success) throw new NotFoundException(`${label} not found`);
    return value;
}
// Query enum values, case-insensitive: "failed" or "FAILED" -> "FAILED"; missing -> undefined
export function parseEnum<T extends string>(value: string | null, schema: z.ZodEnum<{ [K in T]: K }>, name: string): T | undefined {
    if (value === null || value === "") return undefined;
    const parsed = schema.safeParse(value.toUpperCase());
    if (!parsed.success) throw new BadRequestException(`${name} must be one of: ${schema.options.join(", ").toLowerCase()}`);
    return parsed.data as T;
}

// For endpoints whose body is optional: an empty body is {}, a malformed one is still 400
export async function readOptionalJson(req: Request): Promise<unknown> {
    const text = await req.text();
    return text.trim() ? JSON.parse(text) : {};
}
