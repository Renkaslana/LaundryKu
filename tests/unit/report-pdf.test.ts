import { expect, it } from "vitest";
import type { ReportDocument } from "@/server/report-export";
import { MAX_PDF_ROWS, renderReportPdf } from "@/server/report-pdf";

// react-pdf pernah gagal hanya di laporan belasan halaman, jadi uji sampai batas atas.
it("PDF sepanjang batas baris tetap terbentuk", async () => {
  const report: ReportDocument = {
    title: "Laporan transaksi",
    laundryName: "Bersih Jaya",
    fileName: "x",
    info: [{ label: "Periode", value: "Desember" }],
    summary: [{ label: "Total", count: 1, amount: 1000, strong: true }],
    tableTitle: "Transaksi",
    columns: [
      { label: "Waktu", width: 18, kind: "time" },
      { label: "Pelanggan", width: 26 },
      { label: "Jumlah", width: 15, kind: "money" },
    ],
    rows: Array.from({ length: MAX_PDF_ROWS }, (_, i) => [
      new Date(0),
      `Pelanggan ${i}`,
      1000,
    ]),
  };
  const pdf = await renderReportPdf(report);
  expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
}, 30_000);
