import { Droplet } from "lucide-react";

export function Wordmark() {
  return (
    <span className="flex items-center gap-2 text-lg font-bold tracking-tight">
      <Droplet className="text-primary size-5" aria-hidden />
      LaundryKu
    </span>
  );
}
