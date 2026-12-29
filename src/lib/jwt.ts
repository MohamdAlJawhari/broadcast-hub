export function getSecret(): Uint8Array {
  const raw = process.env.JWT_SECRET;
  if (!raw) throw new Error("JWT_SECRET is not set in .env");
  return new TextEncoder().encode(raw);
}