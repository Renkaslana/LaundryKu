import { Droplet } from "lucide-react";
import { cn } from "@/lib/utils";

export function Wordmark({ inverted = false }: { inverted?: boolean }) {
  return (
    <span
      className={cn(
        "flex items-center gap-2 text-lg font-bold tracking-tight",
        inverted && "text-white",
      )}
    >
      {inverted ? (
        <span className="flex size-8 items-center justify-center rounded-lg bg-white">
          <Droplet className="text-primary size-5" aria-hidden />
        </span>
      ) : (
        <Droplet className="text-primary size-5" aria-hidden />
      )}
      LaundryKu
    </span>
  );
}
