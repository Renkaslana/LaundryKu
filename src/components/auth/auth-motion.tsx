"use client";

import { useIsPresent } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode, Ref } from "react";

const ease = [0.22, 1, 0.36, 1] as const;

/** Masuk selalu di kiri dan Daftar selalu di kanan, jadi arah geraknya terbalik sendiri. */
const SIDE = { login: -36, register: 36 };
export type AuthMode = keyof typeof SIDE;

const panel = {
  hidden: {},
  shown: { transition: { delayChildren: 0.14, staggerChildren: 0.05 } },
  exit: {},
};
const heading = {
  hidden: (x: number) => ({ opacity: 0, x }),
  shown: { opacity: 1, x: 0, transition: { duration: 0.45, ease } },
  exit: (x: number) => ({
    opacity: 0,
    x,
    transition: { duration: 0.14, ease: "easeOut" as const },
  }),
};
const item = {
  hidden: { opacity: 0, y: 16 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.26, ease } },
  exit: { opacity: 0, transition: { duration: 0.12 } },
};

/** Isi satu form. Urutan anaknya adalah urutan munculnya; tombol utama ditaruh terakhir. */
export function AuthPanel({
  ref,
  children,
}: {
  /** Dipakai AnimatePresence untuk melepas form lama dari tata letak. */
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  const present = useIsPresent();
  return (
    <m.div
      ref={ref}
      inert={!present}
      variants={panel}
      initial="hidden"
      animate="shown"
      exit="exit"
    >
      {children}
    </m.div>
  );
}

export function PanelHeading({
  mode,
  title,
  children,
}: {
  mode: AuthMode;
  title: string;
  children: ReactNode;
}) {
  return (
    <m.div variants={heading} custom={SIDE[mode]} className="mb-6 space-y-2">
      <h1 className="text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance sm:text-4xl">
        {title}
      </h1>
      <p className="text-muted-foreground text-pretty">{children}</p>
    </m.div>
  );
}

export function Item({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <m.div variants={item} className={className}>
      {children}
    </m.div>
  );
}
