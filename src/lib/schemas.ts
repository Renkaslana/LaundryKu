import { z } from "zod";
import { parseDiscount } from "./order-calc";
import { normalizePhone } from "./phone";
import { MONTH_OPTIONS, PLAN_FEATURES } from "./subscription";
import { unknownVariables } from "./whatsapp";

/**
 * Dipakai form (client) dan server action. Semua field string -> string dan transformasinya
 * idempoten, jadi aman divalidasi dua kali.
 */
const text = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} wajib diisi`)
    .max(max, `Maksimal ${max} karakter`);
const optionalText = (max: number) =>
  z.string().trim().max(max, `Maksimal ${max} karakter`);

const phone = z.string().transform((value, ctx) => {
  const normalized = normalizePhone(value);
  if (!normalized) {
    ctx.addIssue({
      code: "custom",
      message: "Nomor WhatsApp tidak valid, contoh: 0812 3456 7890",
    });
    return z.NEVER;
  }
  return normalized;
});

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Email tidak valid").max(150, "Maksimal 150 karakter"));

export const passwordSchema = z
  .string()
  .min(8, "Password minimal 8 karakter")
  .max(128, "Password maksimal 128 karakter");

export const registerSchema = z.object({
  laundryName: text("Nama usaha laundry", 100),
  ownerName: text("Nama lengkap", 100),
  phone,
  email,
  password: passwordSchema,
});

/** Isian form saja: ulangi password dan persetujuan tidak ikut dikirim ke server. */
export const registerFormSchema = registerSchema
  .extend({
    confirmPassword: z.string().min(1, "Ulangi password Anda"),
    agree: z
      .boolean()
      .refine((agree) => agree, "Setujui dulu untuk membuat akun"),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Password tidak sama",
    // Tetap diperiksa walau isian lain masih salah.
    when: ({ value }) => {
      const { password, confirmPassword } = value as Record<string, unknown>;
      return Boolean(password && confirmPassword);
    },
  });

/** Boleh kosong; jika diisi harus lolos `schema` dan memakai pesan errornya. */
const blankOr = (schema: z.ZodType<string, string>) =>
  z.string().transform((value, ctx) => {
    if (!value.trim()) return "";
    const parsed = schema.safeParse(value);
    if (parsed.success) return parsed.data;
    ctx.addIssue({ code: "custom", message: parsed.error.issues[0]!.message });
    return z.NEVER;
  });

/** Nomor WA atau email, minimal satu, karena salah satunya dipakai untuk masuk. */
const cashierFields = {
  name: text("Nama", 100),
  phone: blankOr(phone),
  email: blankOr(email),
};
const hasLogin = (value: { phone: string; email: string }) =>
  Boolean(value.phone || value.email);
const LOGIN_REQUIRED = {
  path: ["phone"],
  message: "Isi nomor WhatsApp atau email",
};
export const cashierEditSchema = z
  .object(cashierFields)
  .refine(hasLogin, LOGIN_REQUIRED);
export const cashierSchema = z
  .object({ ...cashierFields, password: passwordSchema })
  .refine(hasLogin, LOGIN_REQUIRED);
export const newPasswordSchema = z.object({ password: passwordSchema });

export const profileSchema = z.object({
  name: text("Nama laundry", 100),
  phone,
  address: optionalText(500),
  openingHours: optionalText(100),
});

export const bankSchema = z
  .object({
    bankName: optionalText(50),
    bankAccountName: optionalText(100),
    bankAccountNumber: z
      .string()
      .transform((v) => v.replace(/[\s-]/g, ""))
      .pipe(z.string().regex(/^\d{0,50}$/, "Nomor rekening hanya angka")),
  })
  .superRefine((bank, ctx) => {
    const filled = Object.values(bank).filter(Boolean).length;
    if (filled === 0 || filled === 3) return;
    for (const [key, value] of Object.entries(bank)) {
      if (!value) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: "Lengkapi ketiga data rekening, atau kosongkan semua",
        });
      }
    }
  });

export const receiptSchema = z.object({
  invoicePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{1,10}$/, "1–10 huruf atau angka, tanpa spasi"),
  weightRounding: z.enum(["0.1", "0.5", "1"]),
  receiptFooter: optionalText(500),
});

/** "7000" atau "7.000" -> "7000". Desimal ditolak supaya 7.5 tidak terbaca 75. */
const rupiah = (label: string) =>
  z
    .string()
    .trim()
    .regex(
      /^(\d{1,9}|\d{1,3}(\.\d{3}){1,2})$/,
      "Isi angka rupiah, contoh: 7000",
    )
    .transform((v) => v.replaceAll(".", ""))
    .refine((v) => Number(v) > 0, `${label} harus lebih dari 0`);

/** "2,5" -> "2.5" */
const quantity = z
  .string()
  .trim()
  .regex(/^\d{1,4}([.,]\d{1,2})?$/, "Isi angka, contoh: 2 atau 2,5")
  .transform((v) => v.replace(",", "."));

export const serviceSchema = z.object({
  name: text("Nama layanan", 100),
  unit: z.enum(["kg", "pcs", "pair", "meter"]),
  price: rupiah("Harga"),
  durationHours: z
    .string()
    .trim()
    .regex(/^\d{1,3}$/, "Isi jumlah jam, contoh: 72")
    .refine((v) => Number(v) > 0, "Durasi minimal 1 jam"),
  minQty: quantity,
});

export const customerSchema = z.object({
  name: text("Nama pelanggan", 100),
  phone,
  address: optionalText(500),
  notes: optionalText(500),
  waOptOut: z.boolean(),
});

/** Id dari client: string angka, bukan bigint, karena melewati batas server/client. */
export const idSchema = z
  .string()
  .regex(/^[1-9]\d{0,17}$/)
  .transform(BigInt);

const idString = z.string().regex(/^[1-9]\d{0,17}$/, "Tidak valid");

export const orderSchema = z
  .object({
    customerId: z.string().regex(/^[1-9]\d{0,17}$/, "Pilih pelanggan dulu"),
    items: z
      .array(
        z.object({
          serviceId: idString,
          qty: quantity.refine((v) => Number(v) > 0, "Harus lebih dari 0"),
        }),
      )
      .min(1, "Isi jumlah minimal satu layanan")
      .max(50, "Maksimal 50 layanan")
      .refine(
        (items) => new Set(items.map((i) => i.serviceId)).size === items.length,
        "Layanan tidak boleh dobel",
      ),
    discountType: z.enum(["amount", "percent"]),
    discountValue: z.string().trim(),
    notes: optionalText(500),
  })
  .superRefine((order, ctx) => {
    if (parseDiscount(order.discountType, order.discountValue) === null) {
      ctx.addIssue({
        code: "custom",
        path: ["discountValue"],
        message:
          order.discountType === "percent"
            ? "Isi persen 0 sampai 100"
            : "Isi angka rupiah, contoh: 5000",
      });
    }
  });

export const paymentSchema = z
  .object({
    amount: rupiah("Jumlah"),
    method: z.enum(["cash", "qris", "transfer"]),
    /** Kosong = uang pas. Diabaikan untuk selain tunai. */
    cashReceived: z.union([z.literal(""), rupiah("Uang diterima")], {
      error: "Isi angka rupiah, contoh: 50000",
    }),
  })
  .refine(
    (p) =>
      p.method !== "cash" ||
      !p.cashReceived ||
      Number(p.cashReceived) >= Number(p.amount),
    { path: ["cashReceived"], error: "Uang diterima kurang dari jumlah bayar" },
  );

export const cancelSchema = z.object({
  reason: text("Alasan pembatalan", 500),
});

export const waTokenSchema = z.object({
  // Koma ditolak karena Fonnte membacanya sebagai beberapa token sekaligus.
  token: z
    .string()
    .trim()
    .min(1, "Token wajib diisi")
    .regex(/^[\x21-\x2b\x2d-\x7e]{5,200}$/, "Token tidak valid, salin ulang"),
});

export const templateSchema = z.object({
  body: text("Isi pesan", 1000).superRefine((body, ctx) => {
    const unknown = unknownVariables(body);
    if (unknown.length > 0) {
      ctx.addIssue({
        code: "custom",
        message: `Variabel tidak dikenal: ${unknown.join(", ")}`,
      });
    }
  }),
  isActive: z.boolean(),
});

export type WaTokenInput = z.input<typeof waTokenSchema>;
export type TemplateInput = z.input<typeof templateSchema>;
export type OrderInput = z.input<typeof orderSchema>;
export type PaymentInput = z.input<typeof paymentSchema>;
export type CancelInput = z.input<typeof cancelSchema>;
export type RegisterFormInput = z.input<typeof registerFormSchema>;
export type ProfileInput = z.input<typeof profileSchema>;
export type BankInput = z.input<typeof bankSchema>;
export type ReceiptInput = z.input<typeof receiptSchema>;
export type ServiceInput = z.input<typeof serviceSchema>;
export type CustomerInput = z.input<typeof customerSchema>;

export type ActionFailure = {
  ok: false;
  error: string;
  fieldErrors?: Record<string, string[] | undefined>;
};
export type ActionResult = { ok: true; id?: string } | ActionFailure;
export type CashierInput = z.input<typeof cashierSchema>;
export type CashierEditInput = z.input<typeof cashierEditSchema>;
export type NewPasswordInput = z.input<typeof newPasswordSchema>;

const wholeNumber = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,9}$/, `${label} harus angka`)
    .refine(
      (v) => Number(v) >= min && Number(v) <= max,
      `${label} antara ${min} dan ${max.toLocaleString("id-ID")}`,
    );

/** Dibaca dari FormData bersama gambar bukti transfer. */
export const renewalSchema = z.object({
  planId: z.string(),
  months: z
    .string()
    .refine((v) => MONTH_OPTIONS.some((m) => String(m) === v), "Pilih lamanya"),
  method: z.enum(["transfer", "qris"], "Pilih cara bayar"),
  /** Total yang dilihat pemilik saat membayar; ditolak jika harganya sudah berubah. */
  amount: z.string(),
});

export const rejectPaymentSchema = z.object({
  note: text("Alasan", 200),
});

export const suspendSchema = z.object({
  note: text("Alasan", 200),
});

export const extendSchema = z.object({
  planId: z.string().min(1, "Pilih paket"),
  kind: z.enum(["trial", "active"], "Pilih jenis"),
  days: wholeNumber("Jumlah hari", 1, 730),
  note: text("Alasan", 200),
});

export const planSchema = z.object({
  priceMonthly: wholeNumber("Harga", 1, 10_000_000),
  /** Kosong = tidak terbatas. */
  maxCashiers: z.union([z.literal(""), wholeNumber("Batas kasir", 0, 1000)]),
  isActive: z.boolean(),
  features: z.object(
    Object.fromEntries(
      Object.keys(PLAN_FEATURES).map((key) => [key, z.boolean()]),
    ) as Record<keyof typeof PLAN_FEATURES, z.ZodBoolean>,
  ),
});

export type RejectPaymentInput = z.input<typeof rejectPaymentSchema>;
export type SuspendInput = z.input<typeof suspendSchema>;
export type ExtendInput = z.input<typeof extendSchema>;
export type PlanInput = z.input<typeof planSchema>;
