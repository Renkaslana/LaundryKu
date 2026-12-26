import { ArrowRight, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function AuthSubmit({
  busy,
  children,
}: {
  /** Tulisan selama menunggu, atau kosong jika siap ditekan. */
  busy?: string | false;
  children: ReactNode;
}) {
  return (
    <Button
      type="submit"
      disabled={Boolean(busy)}
      className="group h-12 w-full rounded-xl text-base"
    >
      <span role="status" className="contents">
        {busy || children}
      </span>
      {busy ? (
        <LoaderCircle className="size-5 animate-spin" aria-hidden />
      ) : (
        <ArrowRight
          className="size-5 transition-transform duration-200 group-hover:translate-x-1"
          aria-hidden
        />
      )}
    </Button>
  );
}
