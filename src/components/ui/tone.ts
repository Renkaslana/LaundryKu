/** Warna kartu dan ikon. Kelasnya ditulis utuh supaya terbaca Tailwind. */
export const TONES = {
  blue: {
    chip: "bg-tone-blue",
    wash: "from-tone-blue-soft",
    soft: "bg-tone-blue-soft",
    ink: "text-tone-blue-ink",
  },
  teal: {
    chip: "bg-tone-teal",
    wash: "from-tone-teal-soft",
    soft: "bg-tone-teal-soft",
    ink: "text-tone-teal-ink",
  },
  green: {
    chip: "bg-tone-green",
    wash: "from-tone-green-soft",
    soft: "bg-tone-green-soft",
    ink: "text-tone-green-ink",
  },
  amber: {
    chip: "bg-tone-amber",
    wash: "from-tone-amber-soft",
    soft: "bg-tone-amber-soft",
    ink: "text-tone-amber-ink",
  },
  violet: {
    chip: "bg-tone-violet",
    wash: "from-tone-violet-soft",
    soft: "bg-tone-violet-soft",
    ink: "text-tone-violet-ink",
  },
  rose: {
    chip: "bg-tone-rose",
    wash: "from-tone-rose-soft",
    soft: "bg-tone-rose-soft",
    ink: "text-tone-rose-ink",
  },
} as const;

export type Tone = keyof typeof TONES;
