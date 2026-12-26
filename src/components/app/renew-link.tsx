"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";

/** Tidak tampil di halaman Langganan sendiri. */
export function RenewLink() {
  if (usePathname() === "/app/subscription") return null;
  return (
    <Button asChild variant="outline">
      <Link href="/app/subscription">Perpanjang</Link>
    </Button>
  );
}
