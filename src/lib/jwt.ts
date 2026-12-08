const raw = process.env.JWT_SECRET;
if (!raw) {
  throw new Error("JWT_SECRET is not set in .env");
}
export const secret = new TextEncoder().encode(raw);