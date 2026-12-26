import {
  Document,
  Image,
  Page,
  renderToBuffer,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import "./pdf-font";
import { qrPng, type Receipt } from "./receipt";

const MM = 72 / 25.4;
const styles = StyleSheet.create({
  page: { padding: 5 * MM, fontSize: 8, lineHeight: 1.35 },
  center: { textAlign: "center" },
  bold: { fontFamily: "Helvetica-Bold" },
  title: {
    fontFamily: "Helvetica-Bold",
    fontSize: 11,
    lineHeight: 1.5,
    textAlign: "center",
  },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 6 },
  item: { marginBottom: 2 },
  shrink: { flexShrink: 1 },
  section: {
    borderTopWidth: 0.7,
    borderTopStyle: "dashed",
    borderTopColor: "#000",
    marginTop: 5,
    paddingTop: 5,
  },
  qr: { width: 28 * MM, height: 28 * MM, alignSelf: "center" },
});

/** Lebar kertas 58 mm, tinggi mengikuti isi. */
export async function renderReceiptPdf(receipt: Receipt): Promise<Buffer> {
  const qr = await qrPng(receipt.statusUrl);
  const { laundry } = receipt;
  return renderToBuffer(
    <Document title={`Nota ${receipt.code}`} author={laundry.name}>
      <Page size={[58 * MM]} style={styles.page}>
        <Text style={styles.title}>{laundry.name}</Text>
        {laundry.address && (
          <Text style={styles.center}>{laundry.address}</Text>
        )}
        <Text style={styles.center}>{laundry.phone}</Text>
        <View style={styles.section}>
          <Text style={styles.bold}>{receipt.code}</Text>
          {receipt.info.map(({ label, value }) => (
            <Text key={label}>
              {label}: {value}
            </Text>
          ))}
        </View>
        <View style={styles.section}>
          {receipt.items.map((item) => (
            <View key={item.id} style={styles.item}>
              <Text>{item.name}</Text>
              <View style={styles.row}>
                <Text>{item.detail}</Text>
                <Text>{item.subtotal}</Text>
              </View>
            </View>
          ))}
        </View>
        <View style={styles.section}>
          {receipt.totals.map(({ label, value, strong }, i) => (
            <View
              key={i}
              style={strong ? [styles.row, styles.bold] : styles.row}
            >
              <Text style={styles.shrink}>{label}</Text>
              <Text>{value}</Text>
            </View>
          ))}
          <Text style={[styles.title, { marginTop: 4 }]}>
            {receipt.paymentLabel}
          </Text>
        </View>
        {receipt.notes && (
          <View style={styles.section}>
            <Text>Catatan: {receipt.notes}</Text>
          </View>
        )}
        <View style={styles.section}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- komponen PDF, bukan <img> */}
          <Image src={qr} style={styles.qr} />
          <Text style={styles.center}>Pindai untuk cek status cucian</Text>
          {laundry.footer && (
            <Text style={[styles.center, { marginTop: 4 }]}>
              {laundry.footer}
            </Text>
          )}
        </View>
      </Page>
    </Document>,
  );
}
