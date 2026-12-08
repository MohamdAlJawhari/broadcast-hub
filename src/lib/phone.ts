import { parsePhoneNumberFromString } from "libphonenumber-js";
import { AppException } from "@/exceptions/app-exception";

export function validatePhoneNumber(input: { phone: string; default_country_code: string }) {
    const parsed = parsePhoneNumberFromString(input.phone, {
        defaultCallingCode: input.default_country_code.replace("+", ""),
    });
    if (!parsed || !parsed.isValid()) {
        throw new AppException("Invalid phone number", 400, "invalid_phone");
    }
    return parsed.number;
}