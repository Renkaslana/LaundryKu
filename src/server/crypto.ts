import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/** AES-256-GCM (§18). Format: v1.<iv>.<tag>.<isi>, masing-masing base64url. */
function key() {
  const value = Buffer.from(process.env.ENCRYPTION_KEY ?? "", "base64");
  if (value.length !== 32) {
    throw new Error("ENCRYPTION_KEY harus 32 byte dalam base64");
  }
  return value;
}

/** `context` ikut diikat: ciphertext yang disalin ke laundry lain gagal dibuka. */
export function encryptSecret(plain: string, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [
    "v1",
    ...[iv, cipher.getAuthTag(), body].map((b) => b.toString("base64url")),
  ].join(".");
}

export function decryptSecret(secret: string, context: string) {
  const [version, ...parts] = secret.split(".");
  const [iv, tag, body] = parts.map((p) => Buffer.from(p, "base64url"));
  if (version !== "v1" || !iv || !tag || !body) {
    throw new Error("Format rahasia tidak dikenal");
  }
  const decipher = createDecipheriv("aes-256-gcm", key(), iv, {
    authTagLength: 16,
  });
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString();
}
