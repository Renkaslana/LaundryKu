import ExcelJS from "exceljs";
import { formatDate, formatRupiah } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/order-status";
import { METHOD_LABELS } from "@/lib/payment";
import { wibDay, wibMidnight } from "@/lib/period";
import type { tenantDb } from "./db";
import {
  listPayments,
  listReceivables,
  listReceivers,
  paymentRecap,
  type ReportFilter,
} from "./reports";

type Db = ReturnType<typeof tenantDb>;
type Cell = string | number | Date;
type Column = {
  label: string;
  /** Lebar relatif di PDF, lebar kolom (karakter) di Excel. */
  width: number;
  kind?: "money" | "time";
};

/** Isi laporan yang sama untuk PDF dan Excel. */
export type ReportDocument = {
  title: string;
  laundryName: string;
  fileName: string;
  info: { label: string; value: string }[];
  summary: { label: string; count: number; amount: number; strong?: boolean }[];
  tableTitle: string;
  columns: Column[];
  rows: Cell[][];
};

export async function paymentsDocument(
  db: Db,
  laundryName: string,
  filter: ReportFilter,
): Promise<ReportDocument> {
  const [{ total, methods, cashiers }, payments, receivers] = await Promise.all(
    [
      paymentRecap(db, filter),
      listPayments(db, filter, { order: "asc" }),
      listReceivers(db),
    ],
  );
  const from = formatDate(wibMidnight(filter.from)!);
  const to = formatDate(wibMidnight(filter.to)!);
  return {
    title: "Laporan transaksi",
    laundryName,
    fileName: `laporan-${filter.from}-${filter.to}`,
    info: [
      { label: "Periode", value: from === to ? from : `${from} - ${to}` },
      {
        label: "Metode",
        value: filter.method ? METHOD_LABELS[filter.method] : "Semua",
      },
      {
        label: "Dicatat oleh",
        value: filter.cashier
          ? (receivers.find((r) => r.id === filter.cashier)?.name ??
            "Tidak dikenal")
          : "Semua",
      },
    ],
    summary: [
      ...Object.entries(METHOD_LABELS).map(([method, label]) => ({
        label,
        ...methods[method as keyof typeof METHOD_LABELS],
      })),
      { label: "Total", ...total, strong: true },
      ...cashiers.map(({ label, count, amount }) => ({
        label: `Dicatat oleh ${label}`,
        count,
        amount,
      })),
    ],
    tableTitle: "Transaksi",
    columns: [
      { label: "Waktu", width: 21, kind: "time" },
      { label: "Kode nota", width: 17 },
      { label: "Pelanggan", width: 26 },
      { label: "Metode", width: 11 },
      { label: "Dicatat oleh", width: 20 },
      { label: "Jumlah", width: 15, kind: "money" },
    ],
    rows: payments.map((p) => [
      p.paidAt,
      p.code,
      p.customer,
      METHOD_LABELS[p.method],
      p.cashier,
      p.amount,
    ]),
  };
}

export async function receivablesDocument(
  db: Db,
  laundryName: string,
  now = new Date(),
): Promise<ReportDocument> {
  const orders = await listReceivables(db);
  return {
    title: "Laporan piutang",
    laundryName,
    fileName: `piutang-${wibDay(now)}`,
    info: [{ label: "Per tanggal", value: formatDate(now) }],
    summary: [
      {
        label: "Total piutang",
        count: orders.length,
        amount: orders.reduce((sum, o) => sum + o.remaining, 0),
        strong: true,
      },
    ],
    tableTitle: "Order belum lunas",
    columns: [
      { label: "Tanggal order", width: 21, kind: "time" },
      { label: "Kode nota", width: 17 },
      { label: "Pelanggan", width: 24 },
      { label: "No. WhatsApp", width: 18 },
      { label: "Status", width: 13 },
      { label: "Total", width: 14, kind: "money" },
      { label: "Dibayar", width: 14, kind: "money" },
      { label: "Sisa", width: 14, kind: "money" },
    ],
    rows: orders.map((o) => [
      o.createdAt,
      o.code,
      o.customer,
      o.phone,
      STATUS_LABELS[o.status],
      o.total,
      o.paid,
      o.remaining,
    ]),
  };
}

const dateTime = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

/** Teks sel untuk PDF. */
export function cellText(value: Cell, kind: Column["kind"]) {
  if (value instanceof Date) return dateTime.format(value);
  return kind === "money" ? formatRupiah(value) : String(value);
}

const MONEY = '"Rp"#,##0';
const TIME = "dd/mm/yyyy hh:mm";

/** Uang ditulis sebagai angka dan waktu sebagai tanggal, supaya bisa dijumlah dan diurutkan. */
export async function renderExcel(report: ReportDocument): Promise<Uint8Array> {
  const book = new ExcelJS.Workbook();
  book.creator = "LaundryKu";

  const summary = book.addWorksheet("Ringkasan");
  summary.columns = [{ width: 32 }, { width: 14 }, { width: 18 }];
  summary.addRow([report.title]).font = { bold: true, size: 14 };
  summary.addRow([report.laundryName]);
  for (const { label, value } of report.info) summary.addRow([label, value]);
  summary.addRow([]);
  summary.addRow(["Rekap", "Banyaknya", "Jumlah"]).font = { bold: true };
  for (const { label, count, amount, strong } of report.summary) {
    summary.addRow([label, count, amount]).font = { bold: strong ?? false };
  }
  summary.getColumn(3).numFmt = MONEY;

  const table = book.addWorksheet(report.tableTitle, {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  table.columns = report.columns.map(({ label, width, kind }) => ({
    header: label,
    width,
    style:
      kind === "money"
        ? { numFmt: MONEY }
        : kind === "time"
          ? { numFmt: TIME }
          : {},
  }));
  table.getRow(1).font = { bold: true };
  for (const row of report.rows) {
    table.addRow(
      row.map((value) =>
        // Excel tidak mengenal zona waktu; geser agar yang tertulis jam WIB.
        value instanceof Date
          ? new Date(value.getTime() + 7 * 3_600_000)
          : value,
      ),
    );
  }
  table.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: report.columns.length },
  };
  return new Uint8Array(await book.xlsx.writeBuffer());
}
