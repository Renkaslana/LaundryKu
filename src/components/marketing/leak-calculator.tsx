"use client";

import { useState } from "react";
import { formatRupiah } from "@/lib/format";
import { LEAK, monthlyLeak } from "@/lib/leak";
import { Nota } from "./nota";

export function LeakCalculator({
  planName,
  planPrice,
}: {
  planName: string;
  planPrice: number;
}) {
  const [perDay, setPerDay] = useState(LEAK.initial);
  const { loss, months } = monthlyLeak(perDay, planPrice);
  return (
    <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-6">
      <div data-enter className="lg:col-span-6">
        <h2 className="mkt-h2">Selisih kecil, hilang besar</h2>
        <p className="mkt-body mt-5 max-w-[34rem]">
          Laci kurang sepuluh ribu, satu nota lupa ditagih. Geser sesuai
          perkiraan selisih di laundry Anda, lalu lihat jumlahnya sebulan.
        </p>
        <div className="mt-10 max-w-[34rem]">
          <label htmlFor="selisih" className="mkt-body flex justify-between">
            <span>Selisih per hari</span>
            <strong className="tabular-nums">{formatRupiah(perDay)}</strong>
          </label>
          <input
            id="selisih"
            type="range"
            className="leak-range mt-2"
            min={LEAK.min}
            max={LEAK.max}
            step={LEAK.step}
            value={perDay}
            aria-valuetext={`${formatRupiah(perDay)} per hari`}
            onChange={(e) => setPerDay(Number(e.target.value))}
          />
        </div>
        <p className="mkt-body mt-6 max-w-[34rem] text-slate-300">
          LaundryKu mencatat jam, metode, dan penerima setiap pembayaran, jadi
          selisih bisa dicari di mana asalnya.
        </p>
      </div>
      <div data-enter="picture" className="lg:col-span-5 lg:col-start-8">
        <Nota
          title="Nota selisih"
          className="mx-auto w-full max-w-[420px] px-7 pt-8 pb-12 text-lg leading-8"
          rows={[
            ["Selisih per hari", formatRupiah(perDay)],
            ["Dikali", "30 hari"],
          ]}
        >
          <output htmlFor="selisih" className="mt-4 block">
            <span className="block border-t border-dashed border-slate-400 pt-4">
              Hilang sebulan
            </span>
            <span className="text-destructive block text-[clamp(2.5rem,11vw,3.5rem)] leading-tight font-bold tracking-tight tabular-nums">
              {formatRupiah(loss)}
            </span>
            <span className="mt-4 block border-t border-dashed border-slate-400 pt-4">
              {planName} hanya {formatRupiah(planPrice)} sebulan.{" "}
              {months > 1 && `Uang yang hilang cukup untuk ${months} bulan.`}
            </span>
          </output>
        </Nota>
      </div>
    </div>
  );
}
