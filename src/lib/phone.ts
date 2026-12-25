import { parsePhoneNumberFromString } from "libphonenumber-js";
import BadRequestException from "@/exceptions/bad-request-exception";

// Throws a 400. Register and PATCH me use this one.
export function validatePhoneNumber(input: { phone: string; default_country_code: string }) {
    const result = normalizePhone(input.phone, input.default_country_code);
    if (!result.isValid) {
        throw new BadRequestException("Invalid phone number");
    }
    return result.number;
}

// Never throws. Contacts use this one.
export function normalizePhone(raw: string, countryCode: string) {
    const parsed = parsePhoneNumberFromString(raw, {
        defaultCallingCode: countryCode.replace("+", ""),
    });
    if (!parsed || !parsed.isValid()) {
        return { number: raw.trim(), isValid: false };
    }
    return { number: parsed.number, isValid: true };
}