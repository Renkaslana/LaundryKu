"use client";

import "lenis/dist/lenis.css";
import { useEffect } from "react";

/**
 * Gerak halaman depan (§16.2). GSAP dan Lenis dimuat setelah halaman tampil, dan tidak dimuat sama
 * sekali jika pengunjung memilih gerak minimal. Elemen baru disembunyikan oleh skrip ini, jadi isi
 * tetap terbaca jika skripnya gagal.
 */
export function MarketingMotion() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let stopped = false;
    let cleanup = () => {};

    async function start() {
      const [{ default: gsap }, { ScrollTrigger }, { default: Lenis }] =
        await Promise.all([
          import("gsap"),
          import("gsap/ScrollTrigger"),
          import("lenis"),
        ]);
      if (stopped) return;
      gsap.registerPlugin(ScrollTrigger);

      const lenis = new Lenis({ autoRaf: false, anchors: true });
      lenis.on("scroll", ScrollTrigger.update);
      const tick = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      const mm = gsap.matchMedia();
      mm.add(
        {
          wide: "(min-width: 1024px) and (min-height: 640px)",
          motion: "(prefers-reduced-motion: no-preference)",
        },
        (context) => {
          if (!context.conditions?.motion) return;
          const wide = Boolean(context.conditions.wide);
          enterOnScroll(gsap);
          const hidePapers = paperToDashboard(gsap, wide);
          steps(gsap, wide);
          gsap.fromTo(
            "[data-drift]",
            { yPercent: 0 },
            {
              yPercent: -6,
              ease: "none",
              scrollTrigger: {
                trigger: "[data-hero]",
                start: "top top",
                end: "bottom top",
                scrub: true,
              },
            },
          );
          return hidePapers;
        },
      );

      cleanup = () => {
        mm.revert();
        gsap.ticker.remove(tick);
        lenis.destroy();
      };
    }

    // Jeda singkat supaya tampilan awal tidak tertahan.
    const wait = setTimeout(() => void start(), 400);
    return () => {
      stopped = true;
      clearTimeout(wait);
      cleanup();
    };
  }, []);
  return null;
}

type Gsap = typeof import("gsap").default;

/** Tiap bagian datang menurut urutan baca, sekali saja. */
function enterOnScroll(gsap: Gsap) {
  for (const group of gsap.utils.toArray<HTMLElement>("[data-enter]")) {
    // Yang sudah terlihat tidak disembunyikan lagi, supaya tidak berkedip.
    if (group.getBoundingClientRect().top < innerHeight) continue;
    const picture = group.dataset.enter === "picture";
    gsap.from(picture ? group : group.children, {
      opacity: 0,
      y: picture ? 48 : 24,
      scale: picture ? 0.97 : 1,
      duration: picture ? 0.9 : 0.7,
      stagger: 0.08,
      ease: "power3.out",
      clearProps: "all",
      scrollTrigger: { trigger: group, start: "top 86%", once: true },
    });
  }
}

/** Nota yang berserakan mengumpul, lalu menjadi dasbor. */
function paperToDashboard(gsap: Gsap, wide: boolean) {
  const stage = document.querySelector<HTMLElement>("[data-stage]");
  if (!stage) return;
  const papers = gsap.utils.toArray<HTMLElement>("[data-paper]", stage);
  stage.dataset.ready = "";
  const timeline = gsap.timeline({
    defaults: { ease: "power1.inOut" },
    scrollTrigger: wide
      ? {
          trigger: stage.closest(".hold"),
          start: "top top",
          end: "bottom bottom",
          scrub: 0.6,
        }
      : { trigger: stage, start: "top 60%", end: "top 5%", scrub: 0.6 },
  });
  timeline.fromTo(
    "[data-dashboard]",
    { opacity: 0, scale: 0.86, yPercent: 8 },
    { opacity: 1, scale: 1, yPercent: 0, duration: 0.45 },
    0.4,
  );
  papers.forEach((paper, i) => {
    timeline.fromTo(
      paper,
      { x: 0, y: 0, scale: 1, opacity: 1 },
      {
        x: () =>
          stage.offsetWidth / 2 - paper.offsetLeft - paper.offsetWidth / 2,
        y: () =>
          stage.offsetHeight / 2 - paper.offsetTop - paper.offsetHeight / 2,
        rotation: 0,
        scale: 0.45,
        duration: 0.5,
      },
      i * 0.03,
    );
    timeline.to(paper, { opacity: 0, duration: 0.12 }, 0.44 + i * 0.03);
  });
  timeline.to({}, { duration: 0.12 });
  return () => delete stage.dataset.ready;
}

function steps(gsap: Gsap, wide: boolean) {
  const root = document.querySelector<HTMLElement>("[data-steps]");
  if (!root) return;
  const cards = gsap.utils.toArray<HTMLElement>("[data-step-card]", root);
  if (!wide) {
    for (const card of cards)
      gsap.from(card, {
        opacity: 0,
        y: 32,
        duration: 0.7,
        ease: "power3.out",
        scrollTrigger: { trigger: card, start: "top 88%", once: true },
      });
    return;
  }
  const timeline = gsap.timeline({
    defaults: { ease: "power2.out" },
    scrollTrigger: {
      trigger: root,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.5,
    },
  });
  timeline.fromTo(
    "[data-progress]",
    { scaleX: 0.25 },
    { scaleX: 1, duration: 3, ease: "none" },
    0,
  );
  cards.slice(1).forEach((card, i) => {
    timeline.fromTo(
      card,
      { opacity: 0, y: 90 },
      { opacity: 1, y: 0, duration: 0.7 },
      i + 0.4,
    );
  });
  timeline.to({}, { duration: 0.3 });
}
