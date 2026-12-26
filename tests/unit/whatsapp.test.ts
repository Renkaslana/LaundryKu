import { afterEach, describe, expect, it, vi } from "vitest";
import { templateSchema, waTokenSchema } from "@/lib/schemas";
import {
  EVENT_LIST,
  MESSAGE_EVENTS,
  renderTemplate,
  SAMPLE_VARIABLES,
  unknownVariables,
} from "@/lib/whatsapp";
import { decryptSecret, encryptSecret } from "@/server/crypto";
import { FonnteGateway } from "@/server/services/whatsapp/fonnte";

describe("template pesan", () => {
  it("teks bawaan hanya memakai variabel yang dikenal", () => {
    for (const event of EVENT_LIST) {
      const { body } = MESSAGE_EVENTS[event];
      expect(unknownVariables(body)).toEqual([]);
      expect(renderTemplate(body, SAMPLE_VARIABLES)).not.toMatch(/[{}]/);
    }
  });

  it("isi variabel tidak ikut diproses sebagai template", () => {
    expect(
      renderTemplate("Halo {nama}, {total}", {
        ...SAMPLE_VARIABLES,
        nama: "{link} $& {total}",
        total: "Rp1",
      }),
    ).toBe("Halo {link} $& {total}, Rp1");
  });

  it("menolak variabel salah ketik dan isi kosong", () => {
    const parse = (body: string) =>
      templateSchema.safeParse({ body, isActive: true });
    expect(parse("Halo {nama}").success).toBe(true);
    expect(parse("Halo {nma} {toString}").error?.issues[0]?.message).toBe(
      "Variabel tidak dikenal: {nma}, {toString}",
    );
    expect(parse("  ").success).toBe(false);
  });

  it("token tidak boleh berisi koma, spasi, atau baris baru", () => {
    const ok = (token: string) => waTokenSchema.safeParse({ token }).success;
    expect(ok(" aB3#x_y-Z+9 ")).toBe(true);
    for (const bad of [
      "",
      "aaaaa,bbbbb",
      "aaaa bbbb",
      "aaaa\nbbbb",
      "tokén1",
    ]) {
      expect(ok(bad)).toBe(false);
    }
  });
});

describe("enkripsi token", () => {
  vi.stubEnv("ENCRYPTION_KEY", Buffer.alloc(32, 1).toString("base64"));

  it("bisa dibuka lagi, dan hasilnya berbeda setiap kali", () => {
    const a = encryptSecret("rahasia", "wa:1");
    expect(a).not.toContain("rahasia");
    expect(a).not.toBe(encryptSecret("rahasia", "wa:1"));
    expect(decryptSecret(a, "wa:1")).toBe("rahasia");
  });

  it("gagal jika diubah, dipindah ke laundry lain, atau kuncinya berbeda", () => {
    const secret = encryptSecret("rahasia", "wa:1");
    const parts = secret.split(".");
    parts[3] = Buffer.from("palsu!!").toString("base64url");
    expect(() => decryptSecret(parts.join("."), "wa:1")).toThrow();
    expect(() => decryptSecret(secret, "wa:2")).toThrow();
    expect(() => decryptSecret("bukan-rahasia", "wa:1")).toThrow();
    const short = secret.split(".");
    short[2] = short[2]!.slice(0, 6); // tag GCM yang dipotong
    expect(() => decryptSecret(short.join("."), "wa:1")).toThrow();
    vi.stubEnv("ENCRYPTION_KEY", Buffer.alloc(32, 2).toString("base64"));
    expect(() => decryptSecret(secret, "wa:1")).toThrow();
    vi.stubEnv("ENCRYPTION_KEY", "pendek");
    expect(() => encryptSecret("x", "wa:1")).toThrow(/32 byte/);
  });
});

/** Contoh respons diambil dari docs.fonnte.com. */
describe("gateway Fonnte", () => {
  afterEach(() => vi.unstubAllGlobals());
  const fonnte = new FonnteGateway();
  function reply(body: unknown) {
    const fetch = vi.fn(async (url: string, init: RequestInit) => {
      void url;
      void init;
      return Response.json(body);
    });
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }

  it("mengirim ke nomor 62 dan mengembalikan id pesan", async () => {
    const fetch = reply({
      detail: "success! message in queue",
      id: ["80367170"],
      process: "pending",
      status: true,
    });
    expect(await fonnte.send("TOKEN", "6281234567890", "Halo & salam")).toEqual(
      { id: "80367170" },
    );
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://api.fonnte.com/send");
    expect(init.headers).toEqual({ Authorization: "TOKEN" });
    expect(Object.fromEntries(init.body as URLSearchParams)).toMatchObject({
      target: "6281234567890",
      message: "Halo & salam",
      countryCode: "0",
    });
  });

  it.each([
    [{ Status: false, reason: "token invalid" }, "token"],
    [{ status: false, reason: "insufficient quota" }, "rejected"],
    [{ status: false, reason: "target invalid" }, "rejected"],
    [{ status: false, reason: "device disconnected" }, "disconnected"],
    [{ status: false, reason: "alasan baru" }, "temporary"],
    [null, "temporary"],
  ])("menggolongkan kegagalan %j sebagai %s", async (body, kind) => {
    reply(body);
    await expect(fonnte.send("T", "62", "x")).rejects.toMatchObject({ kind });
  });

  it("gangguan jaringan bersifat sementara dan tidak membocorkan token", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new Error("gagal dengan header TOKEN-RAHASIA");
    });
    const error = await fonnte.status("TOKEN-RAHASIA").catch((e) => e);
    expect(error).toMatchObject({ kind: "temporary" });
    expect(String(error.stack)).not.toContain("TOKEN-RAHASIA");
  });

  it("membaca status perangkat dan QR", async () => {
    reply({ device: "6282227097005", device_status: "connect", status: true });
    expect(await fonnte.status("T")).toEqual({
      connected: true,
      phone: "6282227097005",
    });
    reply({ status: true, url: "iVBORw0KGgo=" });
    expect(await fonnte.link("T", "qr", "62812")).toBe("iVBORw0KGgo=");
    const fetch = reply({ status: true, code: "ABCD1234" });
    expect(await fonnte.link("T", "code", "62812")).toBe("ABCD1234");
    expect(String(fetch.mock.calls[0]![1].body)).toBe(
      "type=code&whatsapp=62812",
    );
    reply({ status: false, reason: "device already connect" });
    expect(await fonnte.link("T", "qr", "62812")).toBeNull();
    reply({ status: true, url: 'x" onerror="alert(1)' });
    await expect(fonnte.link("T", "qr", "62812")).rejects.toMatchObject({
      kind: "temporary",
    });
  });
});
