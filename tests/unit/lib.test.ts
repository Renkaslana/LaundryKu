import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDuration,
  formatQty,
  formatRupiah,
} from "@/lib/format";
import { formatPhone, normalizePhone } from "@/lib/phone";
import {
  bankSchema,
  customerSchema,
  profileSchema,
  receiptSchema,
  serviceSchema,
} from "@/lib/schemas";

describe("nomor HP", () => {
  it.each([
    "081234567890",
    "0812-3456-7890",
    "+62 812 3456 7890",
    "6281234567890",
    "81234567890",
  ])("%s menjadi 62xxx", (input) =>
    expect(normalizePhone(input)).toBe("6281234567890"),
  );
  it.each([
    "",
    "08",
    "0212345678",
    "budi@example.test",
    "0812345678901234",
    "62",
  ])("menolak %j", (input) => expect(normalizePhone(input)).toBeNull());
  it("tampilan bisa dinormalisasi kembali", () => {
    expect(formatPhone("6281234567890")).toBe("0812-3456-7890");
    expect(normalizePhone(formatPhone("6281234567890"))).toBe("6281234567890");
  });
});

describe("format", () => {
  it("rupiah, tanggal WIB, jumlah, durasi", () => {
    expect(formatRupiah("24500")).toBe("Rp24.500");
    expect(formatDate(new Date("2026-12-25T18:00:00Z"))).toBe("26 Des 2026");
    expect(formatQty("2,5")).toBe("2,5");
    expect(formatQty("2.50")).toBe("2,5");
    expect([formatDuration(72), formatDuration(6)]).toEqual([
      "3 hari",
      "6 jam",
    ]);
  });
});

describe("validasi layanan", () => {
  const base = {
    name: "Kiloan",
    unit: "kg",
    price: "7000",
    durationHours: "72",
    minQty: "2",
  };
  it.each([
    ["7000", "7000"],
    ["7.000", "7000"],
    ["1.250.000", "1250000"],
  ])("harga %s dibaca %s", (price, expected) =>
    expect(serviceSchema.parse({ ...base, price }).price).toBe(expected),
  );
  it.each(["0", "-5", "7.5", "7,5", "70.00", "abc", ""])(
    "menolak harga %j",
    (price) =>
      expect(serviceSchema.safeParse({ ...base, price }).success).toBe(false),
  );
  it("berat minimal menerima koma", () => {
    expect(serviceSchema.parse({ ...base, minQty: "2,5" }).minQty).toBe("2.5");
  });
});

describe("skema form", () => {
  it("rekening harus lengkap atau kosong semua", () => {
    const empty = { bankName: "", bankAccountName: "", bankAccountNumber: "" };
    expect(bankSchema.safeParse(empty).success).toBe(true);
    expect(bankSchema.safeParse({ ...empty, bankName: "BCA" }).success).toBe(
      false,
    );
    expect(
      bankSchema.parse({
        bankName: "BCA",
        bankAccountName: "Sari",
        bankAccountNumber: "123-456 7",
      }).bankAccountNumber,
    ).toBe("1234567");
  });

  it("hasil validasi bisa divalidasi lagi (client lalu server)", () => {
    const cases = [
      [
        serviceSchema,
        {
          name: " A ",
          unit: "kg",
          price: "7.000",
          durationHours: "24",
          minQty: "2,5",
        },
      ],
      [
        customerSchema,
        {
          name: "Rina",
          phone: "0812 3456 7890",
          address: "",
          notes: "",
          waOptOut: false,
        },
      ],
      [
        profileSchema,
        { name: "L", phone: "081234567890", address: "", openingHours: "" },
      ],
      [
        receiptSchema,
        { invoicePrefix: "ld", weightRounding: "0.1", receiptFooter: "" },
      ],
    ] as const;
    for (const [schema, input] of cases) {
      const once = schema.parse(input);
      expect(schema.parse(once)).toEqual(once);
    }
  });
});
