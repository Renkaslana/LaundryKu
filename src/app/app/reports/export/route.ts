import type { NextRequest } from "next/server";
import { AuthError } from "@/server/auth";
import { currentSubscription, hasFeature } from "@/server/plan";
import {
  paymentsDocument,
  receivablesDocument,
  renderExcel,
} from "@/server/report-export";
import { MAX_PDF_ROWS, renderReportPdf } from "@/server/report-pdf";
import { parseReportFilter } from "@/server/reports";
import { requireTenantRead } from "@/server/tenant";

const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Unduh laporan transaksi, atau piutang dengan `type=receivables`. Khusus owner dan paket Pro. */
export async function GET(request: NextRequest) {
  try {
    const { db, laundryId } = await requireTenantRead("owner");
    if (!hasFeature(await currentSubscription(db), "export")) {
      return new Response("Ekspor laporan tersedia di paket Pro", {
        status: 403,
      });
    }
    const params = request.nextUrl.searchParams;
    const { name } = await db.laundry.findUniqueOrThrow({
      where: { id: laundryId },
      select: { name: true },
    });
    const report =
      params.get("type") === "receivables"
        ? await receivablesDocument(db, name)
        : await paymentsDocument(
            db,
            name,
            parseReportFilter((key) => params.get(key)),
          );
    const pdf = params.get("format") === "pdf";
    if (pdf && report.rows.length > MAX_PDF_ROWS) {
      return new Response(
        `Laporan ini berisi ${report.rows.length} baris, terlalu banyak untuk PDF. Pilih periode yang lebih pendek atau unduh Excel.`,
        { status: 413 },
      );
    }
    const body = pdf
      ? new Uint8Array(await renderReportPdf(report))
      : await renderExcel(report);
    return new Response(body as Uint8Array<ArrayBuffer>, {
      headers: {
        "Content-Type": pdf ? "application/pdf" : XLSX_TYPE,
        // Nama file hanya berisi huruf, angka, dan tanda hubung.
        "Content-Disposition": `attachment; filename="${report.fileName}.${pdf ? "pdf" : "xlsx"}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    return new Response("Tidak diizinkan", {
      status: error.code === "UNAUTHENTICATED" ? 401 : 403,
    });
  }
}
