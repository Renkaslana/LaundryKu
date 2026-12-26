import type { StaticImageData } from "next/image";

export const NAV = [
  ["#fitur", "Fitur"],
  ["#harga", "Harga"],
  ["#testimoni", "Testimoni"],
  ["#faq", "FAQ"],
] as const;

export type Testimonial = {
  quote: string;
  name: string;
  business: string;
  photo: StaticImageData;
};

/**
 * Hanya testimoni asli dengan izin pemiliknya. Selama kosong, bagian Testimoni dan menunya tidak
 * ditampilkan; begitu diisi, keduanya muncul sendiri.
 */
export const TESTIMONIALS: Testimonial[] = [];

export const navItems = () =>
  NAV.filter(([href]) => href !== "#testimoni" || TESTIMONIALS.length > 0);

export const FAQ = [
  [
    "Apakah LaundryKu bisa diakses di HP?",
    "Bisa. LaundryKu dibuka dari browser di HP maupun laptop, tanpa memasang aplikasi. Butuh koneksi internet, supaya catatan pemilik dan kasir selalu sama.",
  ],
  [
    "Bagaimana cara mendaftar?",
    "Tekan Mulai Sekarang, isi nama laundry, nomor WhatsApp, email, dan password. Setelah itu Anda dipandu mengisi profil dan daftar harga.",
  ],
  [
    "Apakah ada biaya tambahan?",
    "30 hari pertama gratis dengan semua fitur Pro, tanpa kartu. Setelah itu cukup bayar paket yang dipilih. Pesan WhatsApp otomatis memakai akun Fonnte milik Anda, dan biayanya dibayar langsung ke mereka. Tanpa Fonnte, Anda tetap bisa mengabari pelanggan: WhatsApp terbuka dengan pesan yang sudah terisi, tinggal tekan kirim.",
  ],
  [
    "Apakah data saya aman?",
    "Data setiap laundry dipisahkan, jadi laundry lain tidak bisa melihatnya. Kasir tidak bisa membuka omzet dan laporan, dan pelanggan hanya bisa membuka status cuciannya sendiri.",
  ],
  [
    "Apa yang terjadi setelah 30 hari?",
    "Pilih paket dan unggah bukti transfer. Jika terlewat, ada tenggang 3 hari, lalu aplikasi hanya bisa dibaca sampai langganan dibayar. Data Anda tidak dihapus.",
  ],
  [
    "Perlu komputer atau printer?",
    "Tidak wajib. Jika ingin nota kertas, ukurannya sudah pas untuk printer 58 mm. Tanpa printer, nota bisa dikirim lewat WhatsApp atau diunduh sebagai PDF.",
  ],
] as const;
