import { GatewayError, type LinkType, type WhatsAppGateway } from "./gateway";

type FonnteResponse = {
  status?: boolean;
  /** Sebagian error Fonnte memakai "Status" dan "detail". */
  Status?: boolean;
  reason?: string;
  detail?: string;
  id?: (string | number)[];
  device?: string;
  device_status?: string;
  url?: string;
  code?: string;
};

const REJECTED: Record<string, string> = {
  "insufficient quota": "Kuota pesan Fonnte habis",
  "target invalid": "Nomor WhatsApp pelanggan tidak valid",
  "input invalid": "Isi pesan ditolak Fonnte",
};

function toError(response: FonnteResponse) {
  const reason = (response.reason ?? response.detail ?? "").toLowerCase();
  if (reason.includes("token invalid")) {
    return new GatewayError("token", "Token Fonnte tidak valid");
  }
  if (reason.includes("disconnect")) {
    return new GatewayError("disconnected", "WhatsApp laundry terputus");
  }
  const rejected = REJECTED[reason];
  if (rejected) return new GatewayError("rejected", rejected);
  return new GatewayError(
    "temporary",
    `Ditolak Fonnte: ${reason.slice(0, 200) || "tanpa alasan"}`,
  );
}

/** https://docs.fonnte.com. Token dikirim langsung di header, tanpa "Bearer". */
export class FonnteGateway implements WhatsAppGateway {
  private async post(
    path: string,
    token: string,
    fields: Record<string, string> = {},
  ): Promise<FonnteResponse> {
    let response: FonnteResponse;
    try {
      const res = await fetch(`https://api.fonnte.com/${path}`, {
        method: "POST",
        headers: { Authorization: token },
        body: new URLSearchParams(fields),
        signal: AbortSignal.timeout(20_000),
      });
      response = (await res.json()) as FonnteResponse;
    } catch {
      // Error aslinya tidak diteruskan supaya token di header tidak pernah masuk log.
      throw new GatewayError("temporary", "Fonnte tidak bisa dihubungi");
    }
    return response ?? {};
  }

  async send(token: string, to: string, message: string) {
    const response = await this.post("send", token, {
      target: to,
      message,
      countryCode: "0", // nomor sudah 628xx
      connectOnly: "true",
      preview: "false",
    });
    if (response.status !== true) throw toError(response);
    const id = response.id?.[0];
    return { id: id === undefined ? undefined : String(id) };
  }

  async status(token: string) {
    const response = await this.post("device", token);
    if (response.status !== true) throw toError(response);
    return {
      connected: response.device_status === "connect",
      phone: response.device ?? "",
    };
  }

  async link(token: string, type: LinkType, phone: string) {
    const response = await this.post("qr", token, { type, whatsapp: phone });
    const value = type === "qr" ? response.url : response.code;
    if (value) {
      // QR dipasang sebagai data URL, jadi isinya harus benar-benar base64.
      const valid = type === "qr" ? /^[A-Za-z0-9+/=]+$/ : /^[\w-]{4,20}$/;
      if (valid.test(value)) return value;
      throw new GatewayError("temporary", "Balasan Fonnte tidak terbaca");
    }
    if (response.reason === "device already connect") return null;
    throw toError(response);
  }
}
