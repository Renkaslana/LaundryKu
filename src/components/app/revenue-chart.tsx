"use client";

import { type KeyboardEvent, type PointerEvent, useState } from "react";
import { formatCompact, formatDay, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

type Point = { day: string; amount: number };

/** Batas atas sumbu yang bulat, dan setengahnya juga enak dibaca. */
function axisMax(max: number) {
  if (max <= 0) return 0;
  const unit = 10 ** Math.floor(Math.log10(max));
  return (
    [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((step) => step * unit >= max)! *
    unit
  );
}

export function RevenueChart({ points }: { points: Point[] }) {
  const [active, setActive] = useState<number | null>(null);
  const top = axisMax(Math.max(...points.map((p) => p.amount)));
  const total = points.reduce((sum, p) => sum + p.amount, 0);
  const point = active === null ? undefined : points[active];

  function pick(event: PointerEvent<HTMLDivElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - left) / width) * points.length);
    setActive(Math.min(points.length - 1, Math.max(0, index)));
  }

  function move(event: KeyboardEvent) {
    const last = points.length - 1;
    const current = active ?? last;
    const next = {
      ArrowLeft: Math.max(0, current - 1),
      ArrowRight: Math.min(last, current + 1),
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
  }

  return (
    <div>
      <p className="mb-4 tabular-nums" aria-live="polite">
        <span className="block text-2xl font-bold">
          {formatRupiah(point ? point.amount : total)}
        </span>
        <span className="text-muted-foreground text-sm">
          {point ? formatDay(point.day) : `Total ${points.length} hari`}
        </span>
      </p>
      <div className="flex gap-2">
        <div className="relative h-40 flex-1">
          {[1, 0.5, 0].map((part) => (
            <div
              key={part}
              className="border-border absolute inset-x-0 border-t"
              style={{ bottom: `${part * 100}%` }}
            />
          ))}
          <div
            role="slider"
            tabIndex={0}
            aria-label="Omzet per hari, geser dengan tombol panah"
            aria-valuemin={1}
            aria-valuemax={points.length}
            aria-valuenow={(active ?? points.length - 1) + 1}
            aria-valuetext={
              point
                ? `${formatDay(point.day)}: ${formatRupiah(point.amount)}`
                : `Total ${formatRupiah(total)}`
            }
            className="focus-visible:ring-ring/50 absolute inset-0 flex touch-pan-y items-end rounded-sm outline-none focus-visible:ring-[3px]"
            onPointerDown={pick}
            onPointerMove={pick}
            onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
            onKeyDown={move}
            onBlur={() => setActive(null)}
          >
            {points.map(({ day, amount }, i) => (
              <div
                key={day}
                className="flex h-full flex-1 items-end justify-center px-px"
              >
                <div
                  className={cn(
                    "bg-primary w-full max-w-6 rounded-t-[4px] transition-opacity",
                    active !== null && active !== i && "opacity-40",
                  )}
                  style={{
                    height: top ? `${(amount / top) * 100}%` : 0,
                    minHeight: amount > 0 ? 2 : 0,
                  }}
                />
              </div>
            ))}
          </div>
        </div>
        <div
          className="text-muted-foreground relative w-12 text-xs tabular-nums"
          aria-hidden
        >
          {(top ? [1, 0.5, 0] : [0]).map((part) => (
            <span
              key={part}
              className="absolute left-0 translate-y-1/2 whitespace-nowrap"
              style={{ bottom: `${part * 100}%` }}
            >
              {formatCompact(top * part)}
            </span>
          ))}
        </div>
      </div>
      <div
        className="text-muted-foreground mt-2 mr-14 flex justify-between text-xs tabular-nums"
        aria-hidden
      >
        <span>{formatDay(points[0]!.day)}</span>
        <span>{formatDay(points[Math.floor(points.length / 2)]!.day)}</span>
        <span>{formatDay(points.at(-1)!.day)}</span>
      </div>
      <details className="mt-3 text-sm">
        <summary className="text-primary flex min-h-11 cursor-pointer items-center font-medium">
          Lihat angka per hari
        </summary>
        <table className="w-full tabular-nums">
          <thead className="sr-only">
            <tr>
              <th>Tanggal</th>
              <th>Omzet</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {points.toReversed().map(({ day, amount }) => (
              <tr key={day}>
                <td className="py-2">{formatDay(day)}</td>
                <td className="py-2 text-right">{formatRupiah(amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
