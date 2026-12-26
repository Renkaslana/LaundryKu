"use client";

import { Plus } from "lucide-react";
import { LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { FAQ } from "./content";
import { loadMotion } from "./load-motion";

/** Jawaban selalu ada di HTML (mesin pencari, tanpa skrip); yang tertutup tidak bisa difokus. */
export function Faq({ heading }: { heading: React.ReactNode }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section
      id="faq"
      className="mkt-x mkt-y relative grid gap-10 bg-white lg:grid-cols-12 lg:gap-6"
    >
      <noscript>
        <style>{"#faq .faq-panel{height:auto!important}"}</style>
      </noscript>
      <div className="self-start lg:sticky lg:top-28 lg:col-span-5">
        {heading}
      </div>
      <LazyMotion features={loadMotion}>
        <MotionConfig
          reducedMotion="user"
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="lg:col-span-7">
            {FAQ.map(([question, answer], i) => {
              const active = open === i;
              return (
                <div
                  key={question}
                  className={cn(
                    "mb-2 rounded-2xl transition-colors duration-300",
                    active ? "bg-[var(--mist)]" : "hover:bg-blue-50",
                  )}
                >
                  <h3>
                    <button
                      type="button"
                      id={`tanya-${i}`}
                      aria-expanded={active}
                      aria-controls={`jawab-${i}`}
                      onClick={() => setOpen(active ? null : i)}
                      className="flex min-h-18 w-full items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left text-lg font-semibold md:px-7 md:text-xl"
                    >
                      {question}
                      <Plus
                        aria-hidden
                        className={cn(
                          "text-primary size-6 shrink-0 transition-transform duration-300",
                          active && "rotate-45",
                        )}
                      />
                    </button>
                  </h3>
                  <m.div
                    id={`jawab-${i}`}
                    role="region"
                    aria-labelledby={`tanya-${i}`}
                    inert={!active}
                    initial={false}
                    animate={{ height: active ? "auto" : 0 }}
                    style={{ height: i === 0 ? "auto" : 0 }}
                    className="faq-panel overflow-hidden"
                  >
                    <p className="mkt-body max-w-[60ch] px-5 pb-7 md:px-7">
                      {answer}
                    </p>
                  </m.div>
                </div>
              );
            })}
          </div>
        </MotionConfig>
      </LazyMotion>
    </section>
  );
}
