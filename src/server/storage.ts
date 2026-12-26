import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

/**
 * Penyimpanan gambar di disk lokal, di luar public/, dengan nama acak. Untuk produksi ganti isi
 * file ini ke S3/R2 (§11.1); pemanggil hanya mengenal key.
 */
const MAX_BYTES = 2 * 1024 * 1024;
/** Awalan `proof-`: bukti transfer, tidak boleh dilayani lewat route publik. */
const KEY_PATTERN = /^(proof-)?[0-9a-f-]{36}\.png$/;

export const isPrivateKey = (key: string) => key.startsWith("proof-");

export class InvalidImageError extends Error {
  override name = "InvalidImageError";
}

function filePath(key: string) {
  if (!KEY_PATTERN.test(key)) return null;
  const dir = process.env.STORAGE_DIR || "./storage";
  return path.resolve(/* turbopackIgnore: true */ dir, key);
}

/** Gambar selalu didekode dan ditulis ulang, jadi isi berbahaya dan metadata (lokasi) terbuang. */
export async function saveImage(
  file: File,
  { isPrivate = false } = {},
): Promise<string> {
  if (file.size === 0) throw new InvalidImageError("Pilih gambar dulu");
  if (file.size > MAX_BYTES) {
    throw new InvalidImageError("Ukuran gambar maksimal 2 MB");
  }
  let output: Buffer;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()));
    const { format } = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(format)) throw new Error(format);
    // PNG agar tepi kotak QRIS tetap tajam dan mudah dipindai.
    output = await image
      .rotate()
      .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
      .png({ palette: true })
      .toBuffer();
  } catch {
    throw new InvalidImageError("File harus gambar JPG, PNG, atau WebP");
  }
  const key = `${isPrivate ? "proof-" : ""}${randomUUID()}.png`;
  const target = filePath(key)!;
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, output);
  return key;
}

export async function readImage(key: string): Promise<Buffer | null> {
  const target = filePath(key);
  return target
    ? readFile(/* turbopackIgnore: true */ target).catch(() => null)
    : null;
}

export async function deleteImage(key: string) {
  const target = filePath(key);
  if (target) await unlink(target).catch(() => {});
}
