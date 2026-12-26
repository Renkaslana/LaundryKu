import { CircleAlert, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const TONES = {
  info: { icon: Info, box: "bg-selected", ink: "text-primary-strong" },
  warning: {
    icon: TriangleAlert,
    box: "bg-payment-partial-soft",
    ink: "text-payment-partial",
  },
  danger: {
    icon: CircleAlert,
    box: "bg-status-cancelled-soft",
    ink: "text-status-cancelled",
  },
};

/** Masalah yang bertahan, di atas isi halaman. Paling banyak satu per halaman. */
export function Banner({
  tone,
  title,
  children,
  action,
}: {
  tone: keyof typeof TONES;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const { icon: Icon, box, ink } = TONES[tone];
  return (
    <div
      role="status"
      className={cn("flex flex-wrap items-center gap-3 rounded-xl p-4", box)}
    >
      <Icon className={cn("size-5 shrink-0", ink)} aria-hidden />
      <p className="min-w-0 flex-1 basis-56">
        <span className={cn("font-semibold", ink)}>{title}</span> {children}
      </p>
      {action}
    </div>
  );
}
