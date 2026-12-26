export type LinkType = "qr" | "code";
export type DeviceStatus = { connected: boolean; phone: string };

export interface WhatsAppGateway {
  send(token: string, to: string, message: string): Promise<{ id?: string }>;
  status(token: string): Promise<DeviceStatus>;
  /**
   * Penghubung ke HP laundry: `qr` berupa PNG base64, `code` diketik di WhatsApp (untuk yang
   * membuka LaundryKu di HP yang sama). null jika perangkat ternyata sudah tersambung.
   */
  link(token: string, type: LinkType, phone: string): Promise<string | null>;
}

/**
 * - `token`: token salah; tidak ada gunanya mencoba lagi
 * - `disconnected`: nomor laundry terputus dari WhatsApp
 * - `rejected`: pesan ini ditolak (nomor salah, kuota habis)
 * - `temporary`: gangguan jaringan atau alasan yang tidak dikenal
 */
export type GatewayErrorKind =
  "token" | "disconnected" | "rejected" | "temporary";

export class GatewayError extends Error {
  constructor(
    readonly kind: GatewayErrorKind,
    /** Bahasa Indonesia, ditampilkan ke pengguna. */
    message: string,
  ) {
    super(message);
  }
}
