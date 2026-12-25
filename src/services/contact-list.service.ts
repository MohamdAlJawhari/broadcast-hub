import NotFoundException from "@/exceptions/not_found";
import { ContactListRepository } from "@/repository/contact-list.repository";
import { ContactListInput } from "@/types/contact-list";
import logger from "@/lib/logger";

export class ContactListService {
    static async list(userId: string, page: number, limit: number, q: string | undefined) {
        return ContactListRepository.findManyByUser(userId, page, limit, q);
    }

    static async get(listId: number, userId: string) {
        const list = await ContactListRepository.findById(listId, userId);
        if (!list) {
            throw new NotFoundException("Contact list not found");
        }
        return list;
    }

    static async create(userId: string, data: ContactListInput) {
        const list = await ContactListRepository.create(userId, data);
        logger.info("contact list created", { userId, listId: list.id });
        return list;
    }

    static async update(listId: number, userId: string, data: ContactListInput) {
        await this.get(listId, userId); // Ensure the list exists and belongs to the user // throws 404 if not theirs
        return ContactListRepository.update(listId, userId, data);
    }
    static async delete(listId: number, userId: string) {
        await this.get(listId, userId); // Ensure the list exists and belongs to the user // throws 404 if not theirs
        // TODO: 409 if a broadcast using this list is running or paused
        // if (await this.isListInUse(listId, userId)) {
        //     throw new AppException("Cannot delete a list that is in use", 409, "conflict");
        // }
        const result = await ContactListRepository.delete(listId, userId);
        logger.info("contact list deleted", { userId, listId });
        return result;
    }
}