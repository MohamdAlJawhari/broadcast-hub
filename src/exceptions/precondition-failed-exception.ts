// 412: WhatsApp not connected
import { AppException } from "./app-exception";
export default class PreconditionFailedException extends AppException {
    constructor(message: string) { super(message, 412, "precondition_failed"); }
}