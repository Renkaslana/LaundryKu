import { isPrivateKey, readImage } from "@/server/storage";

/** Publik: logo dan QRIS juga tampil di nota dan halaman status pelanggan. Key-nya UUID acak. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  const image = isPrivateKey(key) ? null : await readImage(key);
  if (!image) return new Response("Tidak ditemukan", { status: 404 });
  return new Response(new Uint8Array(image), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
