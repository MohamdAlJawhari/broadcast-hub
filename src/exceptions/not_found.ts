import { AppException } from "./app-exception";

export default class NotFoundException extends AppException {
    constructor(message: string) {
        super(message, 404, "not_found");
    }
}