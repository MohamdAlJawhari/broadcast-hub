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