/** 0812-3456-7890 / +62 812... / 812... -> 6281234567890. null jika bukan nomor HP Indonesia. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[\s().+-]/g, "");
  const phone = digits.replace(/^(?:0|62)?(?=8)/, "62");
  return /^628\d{7,11}$/.test(phone) ? phone : null;
}

/** 6281234567890 -> 0812-3456-7890 */
export function formatPhone(phone: string): string {
  return phone.replace(/^62/, "0").replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3");
}
