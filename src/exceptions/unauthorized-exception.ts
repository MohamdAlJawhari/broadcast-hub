import { AppException } from "./app-exception";

export default class UnauthorizedException  extends AppException {
    constructor(message: string) {
        super(message, 401, "unauthorized");
    }
}