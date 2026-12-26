import QRCode from "qrcode";
import { GatewayError, type LinkType, type WhatsAppGateway } from "./gateway";

/**
 * Pengganti Fonnte untuk development dan test: tidak ada pesan yang benar-benar dikirim.
 * Di development tokennya menentukan perilaku: berisi "salah" = token ditolak,
 * berisi "putus" = nomor terputus, selain itu tersambung.
 */
export class FakeGateway implements WhatsAppGateway {
  readonly sent: { to: string; message: string }[] = [];
  /** Kegagalan untuk pengiriman berikutnya, sesuai urutan. */
  readonly failures: GatewayError[] = [];

  async send(token: string, to: string, message: string) {
    this.checkToken(token);
    const failure = this.failures.shift();
    if (failure) throw failure;
    if (token.includes("putus")) {
      throw new GatewayError("disconnected", "WhatsApp laundry terputus");
    }
    this.sent.push({ to, message });
    if (process.env.NODE_ENV !== "test") {
      console.log(`\n--- WhatsApp ke ${to} (simulasi) ---\n${message}\n---\n`);
    }
    return { id: `fake-${this.sent.length}` };
  }

  async status(token: string) {
    this.checkToken(token);
    return { connected: !token.includes("putus"), phone: "6281200000000" };
  }

  async link(token: string, type: LinkType) {
    if ((await this.status(token)).connected) return null;
    if (type === "code") return "ABCD-1234";
    const png = await QRCode.toBuffer("simulasi LaundryKu", { width: 320 });
    return png.toString("base64");
  }

  private checkToken(token: string) {
    if (token.includes("salah")) {
      throw new GatewayError("token", "Token Fonnte tidak valid");
    }
  }
}
