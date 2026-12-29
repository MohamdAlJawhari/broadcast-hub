// 422: placeholders missing / no valid contacts
import { AppException } from "./app-exception";
export default class UnprocessableException extends AppException {
  constructor(message: string) { super(message, 422, "unprocessable"); }
}