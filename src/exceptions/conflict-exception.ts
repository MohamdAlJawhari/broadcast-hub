import { AppException } from "./app-exception";

export default class ConflictException  extends AppException {
    constructor(message: string) {
        super(message, 409, "conflict");
    }
}