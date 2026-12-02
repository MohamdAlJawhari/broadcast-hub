import { AppException } from "./app-exception";

export default class UniqueException extends AppException {
    constructor(message: string) {
        super(message, 403, "conflict");
    }
}