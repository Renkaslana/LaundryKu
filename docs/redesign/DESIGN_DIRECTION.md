# Arah desain LaundryKu

## 1. Konsep: "Meja kasir yang rapi"

Di meja kasir yang baik, barang yang sering dipakai ada di dekat tangan, sisanya disimpan. Aplikasi mengikuti hal yang sama: **pekerjaan berikutnya selalu paling mudah dilihat dan ditekan, yang lain tenang di belakang.**

Karakternya _modern operational SaaS_: bersih, tegas, padat secukupnya, dan nyaman dipakai seharian.

![Rancangan beranda pemilik](images/beranda-pemilik.webp)

## 2. Prinsip

1. **Kerja dulu, laporan kemudian.** Yang perlu ditangani tampil sebelum grafik.
2. **Satu tindakan utama per layar.** Hanya satu tombol biru penuh.
3. **Warna berarti sesuatu.** Biru untuk tindakan dan pilihan, warna lain hanya untuk status. Tidak ada warna hiasan.
4. **Katakan akibatnya.** Tombol yang mengirim pesan atau menyerahkan barang menyebut akibatnya sebelum ditekan.
5. **Salah tekan harus bisa diperbaiki.** Cegah dulu, jelaskan cara memperbaiki kemudian.
6. **Laptop bukan HP yang dilebarkan.** Tabel dan panel samping di laptop, kartu dan lembar bawah di HP.
7. **Bahasa sehari-hari.** "Uang masuk", "Siap diambil", bukan istilah akuntansi.

## 3. Yang berubah secara visual

| Sekarang                          | Menjadi                                              | Alasan                                                            |
| --------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------- |
| Pita biru besar di belakang judul | Judul gelap di atas latar kebiruan                   | Memberi ruang kerja dan menghilangkan loncatan saat memuat (A-25) |
| Menu samping gradien biru         | Navy rata `#14264F`, menu aktif biru                 | Biru terang disimpan untuk tindakan                               |
| 7 kartu warna-warni bergradien    | Satu strip angka bergaris pemisah                    | Angka mudah dibandingkan (A-12)                                   |
| Bayangan di setiap kartu          | Garis tepi tipis; bayangan hanya untuk yang melayang | Lebih tenang untuk dilihat lama                                   |
| Daftar gaya HP di laptop          | Tabel dengan kolom tetap                             | Mata bergerak lurus ke bawah (A-14)                               |
| Detail selalu pindah halaman      | Panel samping di laptop, halaman penuh di HP         | Posisi di daftar tidak hilang                                     |
| Hijau pekat untuk "Diambil"       | Netral                                               | Yang selesai tidak menuntut perhatian (A-29)                      |

Identitas yang dipertahankan: biru `#2563EB`, logo gantungan, huruf Plus Jakarta Sans, dan ikon garis Lucide.

## 4. Warna, huruf, dan kepadatan

- **Latar** `#F4F7FB`, putih kebiruan. Permukaan kerja putih, sehingga batasnya terlihat tanpa bayangan.
- **Navy** untuk menu samping saja. Teks utama tetap `#0F172A`.
- **Satu huruf**, dibedakan lewat ukuran dan ketebalan. Nominal selalu memakai angka sejajar (_tabular_).
- **Kepadatan:** baris tabel 56 px di laptop, target sentuh minimal 44 px di HP dan tablet.

Rinciannya ada di [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

## 5. Referensi: apa yang diambil

| Produk        | Yang dipelajari                                                 | Yang tidak ditiru                                     |
| ------------- | --------------------------------------------------------------- | ----------------------------------------------------- |
| Linear        | Warna hemat, daftar padat, panel detail tanpa kehilangan posisi | Ketergantungan pada pintasan keyboard, tampilan gelap |
| Stripe        | Hierarki nominal, tabel transaksi, status yang tenang           | Istilah teknis dan kepadatan untuk pengembang         |
| Shopify Admin | Tab daftar, filter, "yang perlu dikerjakan" di beranda          | Menu bertingkat yang dalam                            |

Penilaian ini dari pengetahuan umum tentang pola produk tersebut, bukan hasil membandingkan layar mereka satu per satu.

## 6. Yang dihindari

Gradien, kaca buram, bayangan berlapis, kartu warna-warni, ilustrasi di layar kerja, animasi masuk pada daftar, dan angka tanpa tindakan lanjutan.

## 7. Perubahan terhadap aturan lama

Arah ini **menggantikan** sebagian aturan yang sebelumnya disepakati di PRD §17 dan `CLAUDE.md`: pita biru, menu samping bergradien, dan kartu statistik berwarna. Aturan "jangan putih polos" tetap dihormati lewat latar kebiruan dan menu navy. Kedua dokumen itu diperbarui setelah Anda menyetujui arah ini. Landing page dan halaman masuk tidak berubah.

## 8. Risiko arah ini

- **Bisa terasa terlalu tenang** dibanding versi biru sekarang. Itu disengaja untuk pemakaian harian, tetapi perlu Anda rasakan sendiri lewat gambar rancangan.
- **Pengguna lama harus menyesuaikan posisi menu.** Belum ada pengguna produksi, jadi sekarang waktu paling murah untuk mengubahnya.
