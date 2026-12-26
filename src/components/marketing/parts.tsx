import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Judul yang muncul baris demi baris dari balik topeng. Pemenggalannya disengaja. */
export function MaskedLines({
  lines,
  className,
}: {
  lines: ReactNode[];
  className?: string;
}) {
  return (
    <h2 data-mask className={cn("mkt-h2", className)}>
      {lines.map((line, i) => (
        <span key={i} className="mkt-line">
          <span>
            {line}
            {i < lines.length - 1 && " "}
          </span>
        </span>
      ))}
    </h2>
  );
}

export function CtaLink({
  href,
  children,
  tone = "primary",
  className,
}: {
  href: string;
  children: ReactNode;
  tone?: "primary" | "light" | "outline";
  className?: string;
}) {
  const external = href.startsWith("http");
  const classes = cn(
    "mkt-cta",
    tone === "primary" && "bg-primary text-white hover:bg-primary-strong",
    tone === "light" && "bg-white text-[var(--navy)] hover:bg-blue-100",
    tone === "outline" &&
      "border-primary/40 text-primary hover:border-primary border bg-white",
    className,
  );
  const body = (
    <>
      {children}
      <ArrowRight className="mkt-arrow size-5" aria-hidden />
    </>
  );
  if (href.startsWith("/")) {
    return (
      <Link href={href} prefetch={false} className={classes}>
        {body}
      </Link>
    );
  }
  return (
    <a
      href={href}
      className={classes}
      {...(external && { target: "_blank", rel: "noreferrer" })}
    >
      {body}
    </a>
  );
}
