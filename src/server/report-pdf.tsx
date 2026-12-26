import {
  Document,
  Page,
  renderToBuffer,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { formatRupiah } from "@/lib/format";
import "./pdf-font";
import { cellText, type ReportDocument } from "./report-export";

/** Lebih dari ini pembuatan PDF terlalu lama; Excel tidak dibatasi. */
export const MAX_PDF_ROWS = 2000;

/** Waktu react-pdf naik kuadratik terhadap isi satu <Page>, jadi tabel dipecah. */
const ROWS_PER_CHUNK = 150;

const styles = StyleSheet.create({
  // Tanpa lineHeight: jika diwarisi teks `render` (nomor halaman), react-pdf 4.9 gagal di PDF
  // yang panjang ("unsupported number"). Karena itu lineHeight ada di baris.
  page: { padding: 36, paddingBottom: 48, fontSize: 9 },
  // fontSize wajib ditulis di sebelah lineHeight; kalau tidak, dihitung dari ukuran bawaan 18.
  text: { fontSize: 9, lineHeight: 1.35 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 16, lineHeight: 1.4 },
  heading: {
    fontFamily: "Helvetica-Bold",
    fontSize: 11,
    marginTop: 16,
    marginBottom: 4,
  },
  bold: { fontFamily: "Helvetica-Bold" },
  row: {
    fontSize: 9,
    lineHeight: 1.35,
    flexDirection: "row",
    gap: 6,
    paddingVertical: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: "#cbd5e1",
  },
  header: { borderBottomWidth: 1, borderBottomColor: "#0f172a" },
  summary: { width: 300 },
  right: { textAlign: "right" },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 36,
    right: 36,
    textAlign: "right",
    fontSize: 8,
    color: "#64748b",
  },
});

export async function renderReportPdf(report: ReportDocument) {
  const { columns } = report;
  const cell = (i: number) => ({
    flexGrow: columns[i]!.width,
    flexShrink: 1,
    flexBasis: 0,
    ...(columns[i]!.kind === "money" && { textAlign: "right" as const }),
  });
  const chunks: ReportDocument["rows"][] = [];
  for (let i = 0; i < report.rows.length; i += ROWS_PER_CHUNK) {
    chunks.push(report.rows.slice(i, i + ROWS_PER_CHUNK));
  }
  if (chunks.length === 0) chunks.push([]);

  return renderToBuffer(
    <Document title={report.title} author={report.laundryName}>
      {chunks.map((rows, c) => (
        <Page
          key={c}
          size="A4"
          orientation={columns.length > 6 ? "landscape" : "portrait"}
          style={styles.page}
        >
          {c === 0 && <Heading report={report} />}
          <View style={[styles.row, styles.header, styles.bold]} fixed>
            {columns.map(({ label }, i) => (
              <Text key={label} style={cell(i)}>
                {label}
              </Text>
            ))}
          </View>
          {rows.length === 0 && (
            <Text style={{ marginTop: 6 }}>Tidak ada data.</Text>
          )}
          {rows.map((row, r) => (
            <View key={r} style={styles.row} wrap={false}>
              {row.map((value, i) => (
                <Text key={i} style={cell(i)}>
                  {cellText(value, columns[i]!.kind)}
                </Text>
              ))}
            </View>
          ))}
          <Text
            style={styles.footer}
            fixed
            render={({ pageNumber, totalPages }) =>
              `Halaman ${pageNumber} dari ${totalPages}`
            }
          />
        </Page>
      ))}
    </Document>,
  );
}

function Heading({ report }: { report: ReportDocument }) {
  return (
    <>
      <Text style={styles.title}>{report.title}</Text>
      <Text style={[styles.text, styles.bold]}>{report.laundryName}</Text>
      {report.info.map(({ label, value }) => (
        <Text key={label} style={styles.text}>
          {label}: {value}
        </Text>
      ))}
      <Text style={styles.heading}>Rekap</Text>
      <View style={styles.summary}>
        {report.summary.map(({ label, count, amount, strong }, i) => (
          <View key={i} style={strong ? [styles.row, styles.bold] : styles.row}>
            <Text style={{ flex: 3 }}>{label}</Text>
            <Text style={[styles.right, { flex: 1 }]}>{count}</Text>
            <Text style={[styles.right, { flex: 2 }]}>
              {formatRupiah(amount)}
            </Text>
          </View>
        ))}
      </View>
      <Text style={styles.heading}>{report.tableTitle}</Text>
    </>
  );
}
