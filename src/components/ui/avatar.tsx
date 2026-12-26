import { cn } from "@/lib/utils";

/** Inisial nama. Satu warna untuk semua, supaya tidak lebih menonjol dari datanya. */
export function Avatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const words = name.trim().split(/\s+/);
  const initials = [words[0], words.length > 1 ? words.at(-1) : ""]
    .map((word) => Array.from(word ?? "")[0] ?? "")
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden
      className={cn(
        "bg-selected text-primary-strong flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold",
        className,
      )}
    >
      {initials}
    </span>
  );
}
