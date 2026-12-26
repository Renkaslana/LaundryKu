import { Check } from "lucide-react";
import { StatusBadge } from "@/components/app/status-badge";
import type { OrderStatus } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

const STEPS: {
  text: string;
  field: string;
  status: OrderStatus;
  detail: React.ReactNode;
}[] = [
  {
    text: "Pertama, timbang dan simpan order.",
    field: "bg-slate-200",
    status: "received",
    detail: <Line left="Estimasi selesai" right="28 Des, 08.41" />,
  },
  {
    text: "Lalu cuci. Ganti status cukup satu ketukan.",
    field: "bg-blue-200",
    status: "ironing",
    detail: (
      <>
        <Line left="Dicuci" right="26 Des, 10.05" />
        <Line left="Disetrika" right="27 Des, 14.20" />
      </>
    ),
  },
  {
    text: "Begitu selesai, pelanggan dapat WhatsApp.",
    field: "bg-primary text-white",
    status: "done",
    detail: (
      <>
        <Line left="Selesai" right="27 Des, 16.10" />
        <Line
          left="WhatsApp siap diambil"
          right={<span className="text-status-done font-medium">Terkirim</span>}
        />
      </>
    ),
  },
  {
    text: "Saat diambil, catat lunas.",
    field: "bg-foreground text-white",
    status: "picked_up",
    detail: (
      <>
        <Line left="QRIS, diterima Dimas" right="Rp24.500" />
        <p className="text-status-done mt-3 flex items-center gap-2 text-lg font-bold">
          <Check className="size-5" aria-hidden /> Lunas
        </p>
      </>
    ),
  },
];

function Line({ left, right }: { left: string; right: React.ReactNode }) {
  return (
    <p className="mt-2 flex justify-between gap-3">
      <span>{left}</span>
      <span className="shrink-0 tabular-nums">{right}</span>
    </p>
  );
}

export function OrderSteps() {
  return (
    <section id="cara-kerja" data-steps className="hold">
      <div className="hold-inner flex flex-col">
        <div className="mkt-x pt-24 pb-10 lg:pt-14 lg:pb-8">
          <h2 className="mkt-h2">Dari timbangan sampai lunas</h2>
        </div>
        <div className="hidden h-3 bg-slate-200 lg:block" aria-hidden>
          <div
            data-progress
            className="bg-brand-accent h-full origin-left"
          ></div>
        </div>
        <ol className="grid flex-1 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <li
              key={step.status}
              className={cn(
                "flex flex-col justify-between gap-8 px-5 py-10 md:px-8 lg:justify-start lg:gap-10 lg:p-7",
                step.field,
              )}
            >
              <p className="mkt-h3 max-w-[17rem] lg:min-h-[3.6em] lg:max-w-none lg:text-[clamp(1.5rem,2.1vw,2.25rem)]">
                {step.text}
              </p>
              <div
                data-ui
                data-step-card
                className="text-foreground w-full max-w-[320px] rounded-lg bg-white p-5 text-[15px] lg:mt-[calc(var(--i)*7vh)] lg:max-w-none"
                style={{ "--i": i } as React.CSSProperties}
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-base">LD-2612-0052</strong>
                  <StatusBadge status={step.status} />
                </div>
                <p className="mt-3 font-medium">Rina Marlina</p>
                <Line left="3,5 kg Cuci Kering Setrika" right="Rp24.500" />
                <div className="mt-4 border-t pt-2">{step.detail}</div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
