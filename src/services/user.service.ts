import { UserRepository } from "@/repository/user.repository";

import type { ProfileUpdate } from "@/types/auth";
import type { SafeUser } from "@/types/user";

import { validatePhoneNumber } from "@/lib/phone";

export class UserService {
    static async updateProfile(user: SafeUser, input: ProfileUpdate): Promise<SafeUser> {
        let phone: string | undefined;

        if (input.phone) {
            phone = validatePhoneNumber({
                phone: input.phone,
                default_country_code: input.default_country_code ?? user.defaultCountryCode,
            });
        }
        return UserRepository.update(user.id, {
            userName: input.user_name,
            phone,
            defaultCountryCode: input.default_country_code,
        });
    }
}