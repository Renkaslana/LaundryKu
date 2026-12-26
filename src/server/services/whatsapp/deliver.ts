import { randomInt } from "node:crypto";
import { prisma } from "../../prisma";
import { markDisconnected, openToken } from "./device";
import { getGateway, GatewayError } from "./index";
import { obsoleteReason } from "./messages";

const HOUR = 3_600_000;
/** §15.2: mengurangi risiko nomor laundry diblokir. */
const GAP_MS = [2000, 5000] as const;
export const HOURLY_LIMIT = 200;
/** Pesan yang tertahan lebih lama dari ini sudah tidak berguna bagi pelanggan. */
export const MAX_AGE_MS = 24 * HOUR;

/** Tunda job; `hasSlot` berarti gilirannya sudah dipesan dan tidak perlu mengantre lagi. */
type Wait = { waitMs: number; hasSlot: boolean };

/** Ambil giliran kirim berikutnya milik laundry. Satu UPDATE, jadi aman untuk banyak worker. */
async function reserveSlot(deviceId: bigint) {
  const gap = randomInt(GAP_MS[0], GAP_MS[1] + 1);
  const [row] = await prisma.$queryRaw<{ wait: number }[]>`
    UPDATE wa_devices
    SET next_send_at = GREATEST(now(), COALESCE(next_send_at, now())) + ${gap}::int * interval '1 millisecond'
    WHERE id = ${deviceId}
    RETURNING (extract(epoch FROM next_send_at - now()) * 1000 - ${gap}::int)::float8 AS wait`;
  return Math.floor(row?.wait ?? 0); // kolomnya dibulatkan ke milidetik
}

let platformSlot = 0;

/** Giliran nomor LaundryKu sendiri (pengingat langganan). Cukup di memori: worker-nya satu proses. */
function reservePlatformSlot() {
  const wait = Math.max(0, platformSlot - Date.now());
  platformSlot = Date.now() + wait + randomInt(GAP_MS[0], GAP_MS[1] + 1);
  return wait;
}

/** Berapa lama lagi sampai pengiriman satu jam terakhir turun di bawah batas. */
async function hourlyWait(laundryId: bigint) {
  const oldest = await prisma.notification.findFirst({
    where: { laundryId, status: "sent" },
    orderBy: { sentAt: "desc" },
    skip: HOURLY_LIMIT - 1,
    select: { sentAt: true },
  });
  return oldest?.sentAt ? oldest.sentAt.getTime() + HOUR - Date.now() : 0;
}

/**
 * Kirim satu pesan. Mengembalikan `Wait` jika belum gilirannya, melempar error jika perlu dicoba
 * lagi, dan selesai diam-diam jika sudah terkirim atau tidak layak dikirim. Fonnte tidak punya kunci
 * idempotensi: jika koneksi putus setelah pesan diterima Fonnte, pelanggan bisa menerima dua kali.
 */
export async function deliver(
  id: bigint,
  { hasSlot = false, lastAttempt = false } = {},
): Promise<Wait | undefined> {
  const message = await prisma.notification.findUnique({
    where: { id },
    include: {
      laundry: { include: { waDevice: true } },
      order: { include: { customer: { select: { waOptOut: true } } } },
    },
  });
  if (message?.status !== "queued") return;
  const { laundry, order, laundryId } = message;
  const device = laundry.waDevice;
  const fail = async (error: string): Promise<undefined> => {
    await prisma.notification.updateMany({
      where: { id, status: "queued" },
      data: { status: "failed", error },
    });
  };

  if (Date.now() - message.createdAt.getTime() > MAX_AGE_MS) {
    return fail("Kedaluwarsa, tertahan lebih dari 24 jam");
  }
  // Pengingat langganan dikirim dari nomor LaundryKu, bukan nomor laundry.
  const isPlatform = message.event === "subscription_reminder";
  const platformToken = process.env.PLATFORM_WA_TOKEN;
  if (isPlatform ? !platformToken : !device) {
    return fail("WhatsApp belum dihubungkan");
  }
  if (laundry.deletedAt || laundry.status !== "active") {
    return fail("Laundry dinonaktifkan");
  }
  if (order?.customer.waOptOut) return fail("Pelanggan menolak pesan WhatsApp");
  const obsolete = order && obsoleteReason(message.event, order);
  if (obsolete) return fail(obsolete);

  const limited = isPlatform ? 0 : await hourlyWait(laundryId);
  if (limited > 0) return { waitMs: limited, hasSlot: false };
  if (!hasSlot) {
    const waitMs = isPlatform
      ? reservePlatformSlot()
      : await reserveSlot(device!.id);
    if (waitMs > 0) return { waitMs, hasSlot: true };
  }

  try {
    const { id: providerMessageId } = await getGateway().send(
      isPlatform ? platformToken! : openToken(device!),
      message.customerPhone,
      message.body,
    );
    await prisma.notification.update({
      where: { id },
      data: {
        status: "sent",
        sentAt: new Date(),
        providerMessageId: providerMessageId?.slice(0, 100),
        error: null,
        attempts: { increment: 1 },
      },
    });
  } catch (error) {
    if (!(error instanceof GatewayError)) throw error;
    const { kind } = error;
    if (!isPlatform && (kind === "token" || kind === "disconnected")) {
      await markDisconnected(device!.id, laundryId);
    }
    const final = lastAttempt || kind === "token" || kind === "rejected";
    await prisma.notification.update({
      where: { id },
      data: {
        error: error.message,
        attempts: { increment: 1 },
        ...(final && { status: "failed" as const }),
      },
    });
    if (!final) throw error;
  }
}
