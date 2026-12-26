import nodemailer from "nodemailer";

type Email = { to: string; subject: string; text: string };

export async function sendEmail({ to, subject, text }: Email) {
  const url = process.env.SMTP_URL;
  if (!url) {
    // Email berisi tautan rahasia, jadi jangan pernah masuk log produksi.
    if (process.env.NODE_ENV === "production") {
      throw new Error("SMTP_URL belum diisi; email tidak terkirim");
    }
    console.log(`\n--- Email ke ${to} ---\n${subject}\n\n${text}\n---\n`);
    return;
  }
  await nodemailer
    .createTransport(url)
    .sendMail({ from: process.env.EMAIL_FROM, to, subject, text });
}
