import { AppException } from "./app-exception";

export default class PayloadTooLargeException extends AppException {
    constructor(message: string) {
        super(message, 413, "payload_too_large");
    }
}