export class AppException extends Error {
    constructor(message: string, public status: number, public code?: string) {
        super(message);
        this.name = new.target.name;
    }
}