import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  robots: { index: false },
};

// TODO sebelum dibuka untuk umum: ganti dengan naskah yang sudah disetujui pemilik.
export default function PrivacyPage() {
  return (
    <>
      <h1>Kebijakan Privasi</h1>
      <p>
        Naskah ini masih disusun. LaundryKu masih dalam tahap uji coba dan belum
        dibuka untuk umum.
      </p>
    </>
  );
}
