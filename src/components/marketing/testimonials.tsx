"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";
import { useRef } from "react";
import type { Testimonial } from "./content";

/** Digeser dengan jari di HP atau dengan tombol. Tidak berputar sendiri. */
export function Testimonials({ items }: { items: Testimonial[] }) {
  const track = useRef<HTMLUListElement>(null);
  if (items.length === 0) return null;
  const move = (direction: 1 | -1) => {
    const list = track.current!;
    list.scrollBy({
      left: direction * list.firstElementChild!.clientWidth,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  };
  return (
    <section
      id="testimoni"
      aria-labelledby="judul-testimoni"
      className="mkt-y overflow-hidden bg-white"
    >
      <div className="mkt-x flex items-end justify-between gap-6">
        <h2 id="judul-testimoni" className="mkt-h2">
          Kata pemilik laundry
        </h2>
        {items.length > 1 && (
          <div className="flex gap-2">
            {(
              [
                [-1, "Sebelumnya", ArrowLeft],
                [1, "Berikutnya", ArrowRight],
              ] as const
            ).map(([direction, label, Icon]) => (
              <button
                key={label}
                type="button"
                aria-label={label}
                onClick={() => move(direction)}
                className="text-primary flex size-12 items-center justify-center rounded-full bg-blue-100 transition-colors duration-200 hover:bg-blue-200"
              >
                <Icon aria-hidden />
              </button>
            ))}
          </div>
        )}
      </div>
      <ul
        ref={track}
        tabIndex={0}
        aria-label="Testimoni"
        className="mt-12 flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto"
      >
        {items.map((item) => (
          <li
            key={item.name}
            className="mkt-x grid w-full shrink-0 snap-start items-center gap-8 lg:grid-cols-12"
          >
            <div
              data-reveal
              className="relative h-[320px] overflow-hidden rounded-[1.75rem] lg:col-span-5 lg:h-[460px]"
            >
              <Image
                src={item.photo}
                alt={`${item.name}, ${item.business}`}
                fill
                sizes="(min-width: 1024px) 40vw, 92vw"
                className="object-cover"
              />
            </div>
            <figure className="lg:col-span-7 lg:pl-8">
              <blockquote className="mkt-statement">{item.quote}</blockquote>
              <figcaption className="mt-6">
                <span className="block font-bold">{item.name}</span>
                {item.business}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
