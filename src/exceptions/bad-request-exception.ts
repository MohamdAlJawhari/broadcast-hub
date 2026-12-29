import { AppException } from "./app-exception";

export default class BadRequestException extends AppException {
    constructor(message: string) {
        super(message, 400, "bad_request");
    }
}