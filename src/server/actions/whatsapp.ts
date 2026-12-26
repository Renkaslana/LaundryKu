"use server";

import { revalidatePath } from "next/cache";
import { MessageEvent } from "@/generated/prisma/enums";
import {
  type ActionFailure,
  type ActionResult,
  idSchema,
  templateSchema,
  waTokenSchema,
} from "@/lib/schemas";
import { ORDER_NOT_FOUND, TX_OPTIONS } from "../orders";
import { enqueueMessages } from "../queue";
import { isRateLimited } from "../rate-limit";
import { GatewayError, getGateway, type LinkType } from "../services/whatsapp";
import { checkDevice, openToken, sealToken } from "../services/whatsapp/device";
import { createMessages, obsoleteReason } from "../services/whatsapp/messages";
import {
  invalid,
  requireTenant,
  requireTenantRead,
  runAction,
} from "../tenant";

const NOT_CONNECTED = {
  ok: false,
  error: "WhatsApp belum dihubungkan",
} as const;

/** Batas panggilan ke Fonnte per laundry; error Fonnte menjadi pesan untuk pengguna. */
async function callGateway<T>(
  laundryId: bigint,
  call: () => Promise<T | ActionFailure>,
): Promise<T | ActionFailure> {
  if (isRateLimited(`whatsapp:${laundryId}`, 30, 60_000)) {
    return { ok: false, error: "Terlalu sering, coba lagi satu menit lagi" };
  }
  try {
    return await call();
  } catch (error) {
    if (!(error instanceof GatewayError)) throw error;
    return { ok: false, error: error.message };
  }
}

/** Simpan token perangkat Fonnte setelah terbukti valid. */
export async function connectWhatsApp(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const { db, laundryId, user } = await requireTenant("owner");
    const parsed = waTokenSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { token } = parsed.data;
    const result = await callGateway<ActionResult>(laundryId, async () => {
      const { connected, phone } = await getGateway().status(token);
      const data = {
        provider: "fonnte" as const,
        deviceToken: sealToken(token, laundryId),
        phone: phone.slice(0, 20),
        status: connected ? ("connected" as const) : ("disconnected" as const),
        lastCheckedAt: new Date(),
      };
      await db.$transaction([
        db.waDevice.upsert({
          where: { laundryId },
          create: data,
          update: data,
        }),
        db.activityLog.create({
          data: {
            userId: user.id,
            action: "whatsapp.connected",
            subjectType: "laundry",
            subjectId: laundryId,
            changes: { phone: data.phone }, // token tidak pernah dicatat
          },
        }),
      ]);
      revalidatePath("/app", "layout");
      return { ok: true };
    });
    return result.ok
      ? result
      : { ...result, fieldErrors: { token: [result.error] } };
  });
}

export type LinkResult =
  | { ok: true; connected: true }
  | { ok: true; connected: false; type: LinkType; value: string }
  | ActionFailure;

/** QR atau kode untuk WhatsApp > Perangkat tertaut di HP laundry. */
export async function getWhatsAppLink(type: LinkType): Promise<LinkResult> {
  return runAction<LinkResult>(async () => {
    const { db, laundryId } = await requireTenant("owner");
    const device = await db.waDevice.findFirst();
    if (!device) return NOT_CONNECTED;
    if (type !== "qr" && type !== "code") {
      return { ok: false, error: "Cara menghubungkan tidak dikenal" };
    }
    return callGateway<LinkResult>(laundryId, async () => {
      const value = await getGateway().link(
        openToken(device),
        type,
        device.phone,
      );
      if (value) return { ok: true, connected: false, type, value };
      await checkDevice(device);
      revalidatePath("/app", "layout");
      return { ok: true, connected: true };
    });
  });
}

/** Tanya Fonnte apakah nomornya tersambung sekarang. */
export async function refreshWhatsApp(): Promise<
  { ok: true; connected: boolean } | ActionFailure
> {
  return runAction(async () => {
    const { db, laundryId } = await requireTenantRead("owner");
    const device = await db.waDevice.findFirst();
    if (!device) return NOT_CONNECTED;
    return callGateway(laundryId, async () => {
      const connected = await checkDevice(device);
      const changed = connected !== (device.status === "connected");
      if (changed) revalidatePath("/app", "layout");
      return { ok: true as const, connected };
    });
  });
}

/** Hapus token dari LaundryKu. Perangkat di akun Fonnte tidak diubah. */
export async function removeWhatsApp(): Promise<ActionResult> {
  return runAction(async () => {
    const { db, laundryId, user } = await requireTenantRead("owner");
    const device = await db.waDevice.findFirst();
    if (!device) return NOT_CONNECTED;
    await db.$transaction([
      db.waDevice.deleteMany({ where: { id: device.id } }),
      db.activityLog.create({
        data: {
          userId: user.id,
          action: "whatsapp.removed",
          subjectType: "laundry",
          subjectId: laundryId,
          changes: { phone: device.phone },
        },
      }),
    ]);
    revalidatePath("/app", "layout");
    return { ok: true };
  });
}

export async function saveTemplate(
  event: MessageEvent,
  input: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { db, laundryId } = await requireTenant("owner");
    const parsed = templateSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (!Object.hasOwn(MessageEvent, event)) {
      return { ok: false, error: "Jenis pesan tidak dikenal" };
    }
    await db.messageTemplate.upsert({
      where: { laundryId_event: { laundryId, event } },
      create: { event, ...parsed.data },
      update: parsed.data,
    });
    revalidatePath("/app/settings/whatsapp");
    return { ok: true };
  });
}

/** Kirim nota (F5.5), juga dipakai mengulang pesan yang gagal dengan isi terbaru. */
async function sendNow(
  orderId: bigint,
  event: MessageEvent,
): Promise<ActionResult> {
  const { db } = await requireTenant("owner", "cashier");
  const order = await db.order.findUnique({
    where: { id: orderId, deletedAt: null },
    include: { customer: true },
  });
  if (!order) return ORDER_NOT_FOUND;
  if (!(await db.waDevice.findFirst())) return NOT_CONNECTED;
  if (order.customer.waOptOut) {
    return { ok: false, error: "Pelanggan ini menolak pesan WhatsApp" };
  }
  const obsolete = obsoleteReason(event, order);
  if (obsolete) return { ok: false, error: obsolete };
  const waiting = await db.notification.count({
    where: { orderId, event, status: "queued" },
  });
  if (waiting > 0) {
    return { ok: false, error: "Pesan ini masih menunggu dikirim" };
  }
  const messages = await db.$transaction(
    (tx) => createMessages(tx, event, [orderId], { manual: true }),
    TX_OPTIONS,
  );
  await enqueueMessages(messages);
  revalidatePath("/app", "layout");
  return { ok: true };
}

export async function sendReceipt(orderId: string): Promise<ActionResult> {
  return runAction(async () => {
    const id = idSchema.safeParse(orderId);
    return id.success ? sendNow(id.data, "order_received") : ORDER_NOT_FOUND;
  });
}

export async function resendNotification(
  notificationId: string,
): Promise<ActionResult> {
  return runAction(async () => {
    const { db } = await requireTenant("owner", "cashier");
    const notFound = { ok: false, error: "Pesan tidak ditemukan" } as const;
    const id = idSchema.safeParse(notificationId);
    if (!id.success) return notFound;
    const message = await db.notification.findUnique({
      where: { id: id.data, status: "failed" },
    });
    if (!message?.orderId || message.event === "subscription_reminder") {
      return notFound;
    }
    return sendNow(message.orderId, message.event);
  });
}
