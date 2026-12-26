import { cn } from "@/lib/utils";

/** Kertas nota 58 mm: benda yang dipakai berulang di halaman depan. */
export function Nota({
  title,
  rows,
  total,
  className,
  children,
}: {
  title: string;
  rows: [string, string][];
  total?: [string, string];
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      data-ui
      className={cn("nota px-5 pt-5 pb-8 text-[15px] leading-6", className)}
    >
      <p className="text-center text-base font-bold">{title}</p>
      <dl className="mt-3 border-t border-dashed border-slate-400 pt-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt>{label}</dt>
            <dd className="text-right tabular-nums">{value}</dd>
          </div>
        ))}
        {total && (
          <div className="mt-3 flex justify-between gap-4 border-t border-dashed border-slate-400 pt-3 text-lg font-bold">
            <dt>{total[0]}</dt>
            <dd className="tabular-nums">{total[1]}</dd>
          </div>
        )}
      </dl>
      {children}
    </div>
  );
}
