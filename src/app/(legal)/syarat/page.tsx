import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Syarat dan Ketentuan",
  robots: { index: false },
};

// TODO sebelum dibuka untuk umum: ganti dengan naskah yang sudah disetujui pemilik.
export default function TermsPage() {
  return (
    <>
      <h1>Syarat dan Ketentuan</h1>
      <p>
        Naskah ini masih disusun. LaundryKu masih dalam tahap uji coba dan belum
        dibuka untuk umum.
      </p>
    </>
  );
}
