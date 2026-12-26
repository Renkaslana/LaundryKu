import type { WaDevice } from "@/generated/prisma/client";
import { decryptSecret, encryptSecret } from "../../crypto";
import { sendEmail } from "../../email";
import { prisma } from "../../prisma";
import { getGateway, GatewayError } from "./index";

/** Token terikat ke laundry-nya, jadi baris yang tertukar tidak bisa dipakai. */
const context = (laundryId: bigint) => `wa_device:${laundryId}`;

export const sealToken = (token: string, laundryId: bigint) =>
  encryptSecret(token, context(laundryId));

export function openToken(device: Pick<WaDevice, "deviceToken" | "laundryId">) {
  try {
    return decryptSecret(device.deviceToken, context(device.laundryId));
  } catch {
    throw new GatewayError("token", "Token tidak bisa dibuka, hubungkan ulang");
  }
}

/** Email owner hanya saat berubah dari tersambung menjadi terputus, bukan tiap pengecekan. */
export async function markDisconnected(deviceId: bigint, laundryId: bigint) {
  const { count } = await prisma.waDevice.updateMany({
    where: { id: deviceId, status: "connected" },
    data: { status: "disconnected" },
  });
  if (count === 0) return;
  const owners = await prisma.user.findMany({
    where: { laundryId, role: "owner", isActive: true },
    select: { name: true, email: true },
  });
  const url = new URL("/app/settings/whatsapp", process.env.BETTER_AUTH_URL);
  for (const { name, email } of owners) {
    try {
      await sendEmail({
        to: email,
        subject: "WhatsApp laundry Anda terputus",
        text: `Halo ${name},\n\nNomor WhatsApp laundry Anda terputus, jadi pesan otomatis ke pelanggan berhenti dulu. Hubungkan lagi di sini:\n${url.href}\n\nLink cek status cucian tetap bisa dibuka pelanggan.`,
      });
    } catch (error) {
      console.error("Email WhatsApp terputus gagal dikirim:", error);
    }
  }
}

/** Samakan status di database dengan Fonnte. Gangguan jaringan tidak mengubah status. */
export async function checkDevice(device: WaDevice) {
  const { id, laundryId } = device;
  try {
    const { connected, phone } = await getGateway().status(openToken(device));
    await prisma.waDevice.updateMany({
      where: { id },
      data: {
        lastCheckedAt: new Date(),
        ...(phone && { phone: phone.slice(0, 20) }),
        ...(connected && { status: "connected" as const }),
      },
    });
    if (!connected) await markDisconnected(id, laundryId);
    return connected;
  } catch (error) {
    if (error instanceof GatewayError && error.kind === "token") {
      await markDisconnected(id, laundryId);
    }
    throw error;
  }
}
