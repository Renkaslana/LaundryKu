/** Rekening dan kontak LaundryKu dari env (lihat .env.example). */
export function billingInfo() {
  const {
    BILLING_BANK_NAME: bankName = "",
    BILLING_BANK_ACCOUNT_NAME: accountName = "",
    BILLING_BANK_ACCOUNT_NUMBER: accountNumber = "",
    BILLING_QRIS_URL: qrisUrl = "",
  } = process.env;
  return { bankName, accountName, accountNumber, qrisUrl };
}

/** Tautan chat ke admin LaundryKu, atau null jika nomornya belum diisi. */
export function supportUrl() {
  const phone = process.env.SUPPORT_WHATSAPP?.replace(/\D/g, "");
  return phone ? `https://wa.me/${phone}` : null;
}
