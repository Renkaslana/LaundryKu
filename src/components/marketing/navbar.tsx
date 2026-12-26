"use client";

import { Menu, X } from "lucide-react";
import { AnimatePresence, LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/wordmark";
import { cn } from "@/lib/utils";
import { loadMotion } from "./load-motion";

/** Bening di atas foto, putih begitu halaman digulir. */
export function Navbar({
  items,
}: {
  items: (readonly [href: string, label: string])[];
}) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setScrolled(!entry!.isIntersecting),
    );
    observer.observe(sentinel.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);

  const solid = scrolled || open;
  return (
    <>
      <div ref={sentinel} aria-hidden className="absolute top-0 h-10 w-px" />
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow] duration-300",
          solid && "bg-white shadow-[0_1px_0_rgb(11_27_74/8%)]",
        )}
      >
        <div
          className={cn(
            "mkt-x flex items-center gap-8 transition-transform duration-300",
            "h-18",
          )}
        >
          <Link href="/" aria-label="LaundryKu, ke atas">
            <Wordmark className="text-xl" />
          </Link>
          <nav aria-label="Utama" className="hidden gap-7 lg:flex">
            {items.map(([href, label]) => (
              <a key={href} href={href} className="mkt-link">
                {label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/masuk"
              prefetch={false}
              className="hidden h-11 items-center rounded-full bg-white px-5 font-semibold transition-colors duration-200 hover:bg-blue-100 sm:flex"
            >
              Masuk
            </Link>
            <Link
              href="/daftar"
              prefetch={false}
              className="bg-primary hover:bg-primary-strong flex h-11 items-center rounded-full px-5 font-semibold text-white transition-colors duration-200"
            >
              Mulai<span className="hidden sm:inline">&nbsp;Sekarang</span>
            </Link>
            <button
              ref={toggle}
              type="button"
              aria-expanded={open}
              aria-controls="menu-hp"
              aria-label={open ? "Tutup menu" : "Buka menu"}
              onClick={() => setOpen(!open)}
              className="-mr-2 flex size-11 items-center justify-center rounded-full lg:hidden"
            >
              {open ? <X aria-hidden /> : <Menu aria-hidden />}
            </button>
          </div>
        </div>
        <LazyMotion features={loadMotion}>
          <MotionConfig reducedMotion="user">
            <AnimatePresence>
              {open && (
                <m.nav
                  id="menu-hp"
                  aria-label="Menu"
                  initial={{ opacity: 0, y: -12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="mkt-x absolute inset-x-0 top-full -z-10 bg-white pb-6 shadow-lg lg:hidden"
                >
                  {[...items, ["/masuk", "Masuk"] as const].map(
                    ([href, label]) => (
                      <a
                        key={href}
                        href={href}
                        onClick={() => setOpen(false)}
                        className="flex h-14 items-center text-2xl font-bold tracking-tight"
                      >
                        {label}
                      </a>
                    ),
                  )}
                </m.nav>
              )}
            </AnimatePresence>
          </MotionConfig>
        </LazyMotion>
      </header>
    </>
  );
}
