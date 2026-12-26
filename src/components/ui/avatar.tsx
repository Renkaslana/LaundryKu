import { cn } from "@/lib/utils";
import { type Tone, TONES } from "./tone";

const ORDER: Tone[] = ["blue", "teal", "violet", "amber", "green", "rose"];

/** Inisial berwarna. Warnanya tetap untuk nama yang sama. */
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
  const hash = Array.from(name).reduce(
    (sum, char) => sum + char.codePointAt(0)!,
    0,
  );
  const tone = TONES[ORDER[hash % ORDER.length]!];
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold",
        tone.soft,
        tone.ink,
        className,
      )}
    >
      {initials}
    </span>
  );
}
