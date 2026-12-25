import { findPlaceholders, renderMessage } from "@/lib/template";
import { randomBytes, createCipheriv, createDecipheriv, } from "node:crypto";


const algorithm = "aes-256-gcm";

// Generate a 256-bit encryption key
const key = randomBytes(32);

// Encrypt
function encrypt(text: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv(algorithm, key, iv);
    const encrypted = Buffer.concat([
        cipher.update(text, "utf8"),
        cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    return {
        encrypted: encrypted.toString("hex"),
        iv: iv.toString("hex"),
        authTag: authTag.toString("hex"),
    };
}

// Decrypt
function decrypt(data: {
    encrypted: string;
    iv: string;
    authTag: string;
}) {
    const decipher = createDecipheriv(
        algorithm,
        key,
        Buffer.from(data.iv, "hex")
    );

    decipher.setAuthTag(Buffer.from(data.authTag, "hex"));

    const decrypted = Buffer.concat([
        decipher.update(Buffer.from(data.encrypted, "hex")),
        decipher.final(),
    ]);

    return decrypted.toString("utf8");
}

// Test
const originalText = "Hello, this is a secret message!";

const encryptedData = encrypt(originalText);
const decryptedText = decrypt(encryptedData);

console.log("Original:", originalText);
console.log("Encrypted:", encryptedData);
console.log("Decrypted:", decryptedText);

console.log("Match:", originalText === decryptedText);

console.log(findPlaceholders("Hi {{ name }}, {{order}} for {{name}}")); // ["name", "order"]
console.log(renderMessage("Hi {{name}}, {{city}}!", { name: "Maya" }));  // "Hi Maya, !"