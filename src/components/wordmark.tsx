import { cn } from "@/lib/utils";

/** Logo hanger, digambar ulang dari aset merek supaya tajam di ukuran kecil. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M18.4 9.6a5.7 5.7 0 1 1 8.7 4.8c-2 1.200-3.100 2-3.100 4" />
      <path d="M24 18.400 43.400 28.800c3.200 1.800 2 6.700-1.700 6.700H6.300c-3.700 0-4.900-4.900-1.700-6.700Z" />
    </svg>
  );
}

export function Wordmark({
  inverted = false,
  className,
}: {
  inverted?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex items-center gap-2 text-lg font-bold tracking-tight",
        inverted && "text-white",
        className,
      )}
    >
      {inverted ? (
        <span className="flex size-8 items-center justify-center rounded-lg bg-white">
          <LogoMark className="text-primary h-5 w-6" />
        </span>
      ) : (
        <LogoMark className="text-primary h-6 w-7" />
      )}
      LaundryKu
    </span>
  );
}
