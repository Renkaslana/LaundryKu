import { describe, expect, it } from "vitest";
import {
  doneNotice,
  statusEffects,
  type StatusTarget,
} from "@/lib/status-effects";

const order = (change: Partial<StatusTarget> = {}): StatusTarget => ({
  status: "ironing",
  remaining: 0,
  notify: true,
  ...change,
});

describe("akibat perubahan status", () => {
  it("tidak menjanjikan pesan saat WhatsApp terputus", () => {
    expect(doneNotice(false)).toContain("langsung mengabari");
    expect(doneNotice(true)).toContain("terputus");
    expect(doneNotice(true)).not.toContain("langsung");
  });

  it("menghitung pesan hanya saat menjadi selesai", () => {
    const orders = [order(), order({ notify: false }), order()];
    expect(statusEffects(orders, "done").messages).toBe(2);
    expect(statusEffects(orders, "ironing").messages).toBe(0);
    expect(statusEffects(orders, "picked_up").messages).toBe(0);
  });

  it("koreksi mundur dari diambil tidak mengirim pesan", () => {
    const orders = [order({ status: "picked_up" })];
    expect(statusEffects(orders, "done").messages).toBe(0);
  });

  it("menandai yang belum lunas hanya saat diserahkan", () => {
    const owed = order({ status: "done", remaining: 5000 });
    const orders = [order({ status: "done" }), owed];
    expect(statusEffects(orders, "picked_up").unpaid).toEqual([owed]);
    expect(statusEffects(orders, "done").unpaid).toEqual([]);
  });
});
