/** "Rina Wulandari" -> "Ri***". Nama dua huruf atau kurang hanya menampilkan huruf pertama. */
export function maskName(name: string): string {
  const letters = Array.from(name.trim().split(/\s+/)[0] ?? "");
  return `${letters.slice(0, letters.length > 2 ? 2 : 1).join("")}***`;
}
