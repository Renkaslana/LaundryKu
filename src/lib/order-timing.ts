import type { OrderStatus } from "@/generated/prisma/enums";
import { formatDateTime, formatDay, formatDuration } from "./format";
import { EDITABLE_STATUSES } from "./order-status";
import { addDays, wibDay } from "./period";

/** "Hari ini, 18.54", "Besok, 08.41", atau "28 Des, 08.41". */
export function formatWhen(date: Date, now: Date) {
  const text = formatDateTime(date);
  const time = text.slice(text.lastIndexOf(" ") + 1);
  const today = wibDay(now);
  if (wibDay(date) === today) return `Hari ini, ${time}`;
  if (wibDay(date) === addDays(today, 1)) return `Besok, ${time}`;
  return text;
}

type Timed = {
  status: OrderStatus;
  createdAt: Date;
  estimatedDoneAt: Date;
  doneAt: Date | null;
  pickedUpAt: Date | null;
  cancelledAt: Date | null;
};

/** Waktu yang penting untuk keadaan order sekarang. */
export function orderTiming(order: Timed, now: Date) {
  if (EDITABLE_STATUSES.includes(order.status)) {
    const late = order.estimatedDoneAt < now;
    const when = formatWhen(order.estimatedDoneAt, now);
    return { text: late ? `Lewat ${lowerFirst(when)}` : when, late };
  }
  const day = (date: Date) =>
    wibDay(date) === wibDay(now) ? "hari ini" : formatDay(wibDay(date));
  const text = {
    done: order.doneAt ? `Siap sejak ${day(order.doneAt)}` : "Siap diambil",
    picked_up: `Diambil ${day(order.pickedUpAt ?? order.createdAt)}`,
    cancelled: `Dibatalkan ${day(order.cancelledAt ?? order.createdAt)}`,
  }[order.status as "done" | "picked_up" | "cancelled"];
  return { text, late: false };
}

export const lowerFirst = (text: string) =>
  text.charAt(0).toLowerCase() + text.slice(1);

const weekday = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Jakarta",
});

/** "Selesai Senin, 28 Des". Di bawah sehari memakai lamanya, supaya tidak basi di form yang lama terbuka. */
export const estimateText = (from: number, hours: number) =>
  hours < 24
    ? `Selesai dalam ${formatDuration(hours)}`
    : `Selesai ${weekday.format(new Date(from + hours * 3_600_000))}`;
