import { AppException } from "./app-exception";

export default class ForbiddenException  extends AppException {
    constructor(message: string) {
        super(message, 403, "forbidden");
    }
}