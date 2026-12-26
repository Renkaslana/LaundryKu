"use client";

import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import type { ComponentProps, ReactNode } from "react";

/** Gerak aplikasi: paling lama 250 ms dan mengikuti setelan "kurangi gerakan" di HP (§17.0). */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig
        reducedMotion="user"
        transition={{ duration: 0.2, ease: "easeOut" }}
      >
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}

/** Muncul dari bawah, dan turun lagi saat hilang jika dibungkus AnimatePresence. */
export function SlideUp(props: ComponentProps<typeof m.div>) {
  return (
    <m.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
      {...props}
    />
  );
}
