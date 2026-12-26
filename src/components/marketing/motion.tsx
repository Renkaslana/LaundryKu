"use client";

import { useEffect } from "react";

/**
 * Gerak yang mengikuti gulir (§16.2). GSAP dimuat setelah halaman tampil, dan tidak dimuat sama
 * sekali jika pengunjung memilih gerak minimal. Elemen baru disembunyikan oleh skrip ini, jadi isi
 * tetap terbaca jika skripnya gagal. Elemen yang digerakkan di sini tidak boleh memakai Motion atau
 * transisi transform/opacity CSS.
 */
export function MarketingMotion() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let stopped = false;
    let cleanup = () => {};

    async function start() {
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (stopped) return;
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.config({ ignoreMobileResize: true });
      const mm = gsap.matchMedia();
      mm.add(
        {
          motion: "(prefers-reduced-motion: no-preference)",
          tablet: "(min-width: 768px)",
          desktop: "(min-width: 1024px) and (min-height: 600px)",
        },
        (context) => {
          const { motion, tablet, desktop } = context.conditions!;
          if (!motion) return;
          const drift = desktop ? 1 : tablet ? 0.5 : 0.3;
          // Urutannya mengikuti halaman: bagian yang berhenti mengubah tinggi, jadi harus lebih dulu.
          const unpin = desktop ? pinnedFeatures(gsap) : undefined;
          if (!desktop) stackedFeatures(gsap);
          hero(gsap, drift);
          headings(gsap);
          problem(gsap, drift);
          how(gsap, Boolean(desktop));
          pricing(gsap);
          closing(gsap, drift);
          ScrollTrigger.sort();
          ScrollTrigger.refresh();
          return unpin;
        },
      );
      cleanup = () => mm.revert();
    }

    // Jeda singkat supaya tampilan awal tidak tertahan.
    const wait = setTimeout(() => void start(), 350);
    return () => {
      stopped = true;
      clearTimeout(wait);
      cleanup();
    };
  }, []);
  return null;
}

type Gsap = typeof import("gsap").default;

const all = (selector: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<HTMLElement>(selector));

/** Yang sudah terlihat tidak disembunyikan lagi, supaya tidak berkedip. */
const isBelow = (element: Element) =>
  element.getBoundingClientRect().top > innerHeight * 0.9;

function hero(gsap: Gsap, drift: number) {
  gsap.to("[data-hero-photo]", {
    yPercent: 10 * drift,
    ease: "none",
    scrollTrigger: {
      trigger: "[data-hero]",
      start: "top top",
      end: "bottom top",
      scrub: true,
    },
  });
}

function headings(gsap: Gsap) {
  for (const heading of all("[data-mask]").filter(isBelow)) {
    if (heading.closest("[data-pinned]")) continue;
    gsap.from(all(".mkt-line > span", heading), {
      yPercent: 112,
      duration: 0.95,
      stagger: 0.1,
      ease: "power3.out",
      scrollTrigger: { trigger: heading, start: "top 84%", once: true },
    });
  }
}

/** Latar putih menjadi biru muda, fotonya terbuka dari kiri, dan tiap masalah menyala bergiliran. */
function problem(gsap: Gsap, drift: number) {
  const root = "[data-problem]";
  gsap.fromTo(
    "[data-tint]",
    { opacity: 0 },
    {
      opacity: 1,
      ease: "none",
      scrollTrigger: {
        trigger: root,
        start: "top 30%",
        end: "bottom 80%",
        scrub: true,
      },
    },
  );
  for (const photo of all("[data-reveal]").filter(isBelow)) {
    gsap.fromTo(
      photo,
      { clipPath: "inset(0% 100% 0% 0% round 2rem)" },
      {
        clipPath: "inset(0% 0% 0% 0% round 2rem)",
        duration: 1.2,
        ease: "power3.inOut",
        clearProps: "clipPath",
        scrollTrigger: { trigger: photo, start: "top 78%", once: true },
      },
    );
  }
  gsap.fromTo(
    "[data-parallax]",
    { yPercent: -6 * drift },
    {
      yPercent: 6 * drift,
      ease: "none",
      scrollTrigger: {
        trigger: root,
        start: "top bottom",
        end: "bottom top",
        scrub: true,
      },
    },
  );
  for (const pain of all("[data-pain]").filter(isBelow)) {
    gsap.fromTo(
      pain,
      { opacity: 0.55, x: 36 * drift },
      {
        opacity: 1,
        x: 0,
        ease: "power1.out",
        scrollTrigger: {
          trigger: pain,
          start: "top 88%",
          end: "top 58%",
          scrub: 0.4,
        },
      },
    );
  }
}

/** Satu-satunya bagian yang berhenti. Gambar berikutnya naik menutupi yang lama, teks ikut berganti. */
function pinnedFeatures(gsap: Gsap) {
  const root = document.querySelector<HTMLElement>("[data-features]");
  if (!root) return;
  root.dataset.pinned = "";
  const texts = all("[data-feature-text]", root);
  const visuals = all("[data-feature-visual]", root);
  const inners = all("[data-feature-inner]", root);
  const bars = all("[data-feature-bar]", root);
  gsap.set(texts.slice(1), { opacity: 0, y: 40 });
  gsap.set(visuals.slice(1), { clipPath: "inset(100% 0% 0% 0%)" });

  const timeline = gsap.timeline({
    defaults: { ease: "power2.inOut" },
    scrollTrigger: {
      trigger: root,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.5,
    },
  });
  texts.forEach((text, i) => {
    timeline.to(bars[i]!, { scaleX: 1, duration: 1, ease: "none" }, i);
    if (i === 0) return;
    const at = i - 0.28;
    timeline
      .to(texts[i - 1]!, { opacity: 0, y: -40, duration: 0.22 }, at)
      .to(inners[i - 1]!, { scale: 1.06, duration: 0.55 }, at)
      .to(visuals[i]!, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.55 }, at)
      .fromTo(inners[i]!, { yPercent: 14 }, { yPercent: 0, duration: 0.55 }, at)
      .to(text, { opacity: 1, y: 0, duration: 0.26 }, at + 0.24);
  });
  return () => delete root.dataset.pinned;
}

function stackedFeatures(gsap: Gsap) {
  for (const visual of all("[data-feature-visual]").filter(isBelow)) {
    gsap.from(visual, {
      opacity: 0,
      y: 32,
      duration: 0.8,
      ease: "power2.out",
      clearProps: "all",
      scrollTrigger: { trigger: visual, start: "top 88%", once: true },
    });
  }
}

/** Garis berjalan mengikuti gulir; angka membesar saat gilirannya tiba. */
function how(gsap: Gsap, desktop: boolean) {
  const root = document.querySelector<HTMLElement>("[data-how]");
  if (!root) return;
  gsap.fromTo("[data-how-line]", desktop ? { scaleX: 0 } : { scaleY: 0 }, {
    ...(desktop ? { scaleX: 1 } : { scaleY: 1 }),
    ease: "none",
    scrollTrigger: {
      trigger: root,
      start: desktop ? "top 55%" : "top 40%",
      end: desktop ? "bottom 95%" : "bottom 80%",
      scrub: 0.4,
    },
  });
  for (const step of all("[data-step]", root).filter(isBelow)) {
    const timeline = gsap.timeline({
      defaults: { ease: "power3.out" },
      scrollTrigger: { trigger: step, start: "top 80%", once: true },
    });
    timeline
      .from(step.querySelector("[data-step-number]"), {
        scale: 0.4,
        opacity: 0,
        duration: 0.8,
      })
      .from(step.querySelector("h3"), { opacity: 0, y: 20, duration: 0.6 }, 0.2)
      .fromTo(
        step.querySelector("[data-step-visual]"),
        { clipPath: "inset(100% 0% 0% 0% round 1.75rem)" },
        {
          clipPath: "inset(0% 0% 0% 0% round 1.75rem)",
          duration: 1,
          clearProps: "clipPath",
        },
        0.2,
      );
  }
}

function pricing(gsap: Gsap) {
  const cards = all("[data-plan]").filter(isBelow);
  if (cards.length === 0) return;
  gsap.from(cards, {
    opacity: 0,
    y: 56,
    duration: 0.8,
    stagger: 0.12,
    ease: "power3.out",
    clearProps: "all",
    scrollTrigger: { trigger: cards[0]!, start: "top 86%", once: true },
  });
}

/** Penutup membuka seperti layar bioskop, lalu tombol muncul paling akhir. */
function closing(gsap: Gsap, drift: number) {
  const root = document.querySelector<HTMLElement>("[data-closing]");
  if (!root || !isBelow(root)) return;
  gsap.fromTo(
    "[data-closing-inner]",
    { scale: 1 + 0.16 * drift, yPercent: -5 * drift },
    {
      scale: 1,
      yPercent: 0,
      ease: "none",
      scrollTrigger: {
        trigger: root,
        start: "top bottom",
        end: "bottom bottom",
        scrub: true,
      },
    },
  );
  gsap.from("[data-closing-photo]", {
    opacity: 0,
    duration: 1.3,
    ease: "power2.inOut",
    scrollTrigger: { trigger: root, start: "top 62%", once: true },
  });
  gsap.from("[data-closing-text], [data-closing-cta]", {
    opacity: 0,
    y: 24,
    duration: 0.8,
    stagger: 0.25,
    delay: 0.45,
    ease: "power2.out",
    scrollTrigger: { trigger: root, start: "top 50%", once: true },
  });
}
