import { ArrowRight } from "lucide-react";

export type StateSide = { label: string; date?: string };

/** "Dari … menjadi …": akibat aksi admin, terlihat sebelum disimpan. */
export function StateChange({ from, to }: { from: StateSide; to: StateSide }) {
  const side = (name: string, { label, date }: StateSide) => (
    <div className="min-w-0 flex-1">
      <dt className="text-muted-foreground text-[0.8125rem]">{name}</dt>
      <dd className="font-semibold break-words">{label}</dd>
      {date && <dd className="text-sm">sampai {date}</dd>}
    </div>
  );
  return (
    <dl className="bg-secondary flex items-center gap-3 rounded-lg p-3 tabular-nums">
      {side("Sekarang", from)}
      <ArrowRight
        className="text-muted-foreground size-5 shrink-0"
        aria-hidden
      />
      {side("Menjadi", to)}
    </dl>
  );
}
