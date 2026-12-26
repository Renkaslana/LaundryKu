# Audit layar kasir

Tanggal: 26 Desember 2026, setelah redesign R0 sampai R7. Lingkup: semua layar yang bisa dibuka kasir.

**Status:** K-01 sampai K-11 sudah diperbaiki di hari yang sama. Isi di bawah adalah keadaan saat diaudit.

## Kesimpulan

Layar kasir memakai tampilan yang sama dengan pemilik, dan pekerjaan hariannya berjalan lancar. Tidak ada kebocoran akses. Yang perlu dibenahi terutama **petunjuk saat ada yang salah**: kasir tidak bisa memperbaiki sendiri, tetapi aplikasi hampir tidak memberi tahu harus berbuat apa.

## Cara memeriksa

- 13 layar kasir dibuka di lebar 360, 768, dan 1440 px di salinan database, dengan pemeriksaan otomatis untuk isi yang meluber, kontras teks, ukuran tombol, dan galat browser.
- Alur yang dijalankan sampai tersimpan: cari pelanggan, terima pembayaran, tandai diambil, order baru dengan pelanggan baru, dan ubah status.
- Keadaan khusus: WhatsApp terputus, tidak ada layanan aktif, dan langganan habis.

**Batas:** hanya di Chrome, dan belum dengan kasir sungguhan, printer termal, atau WhatsApp sungguhan. Ubah order dan ubah pelanggan hanya dibuka, tidak disimpan. Ubah status massal hanya sampai memilih order.

## Beda dengan pemilik

| Bagian           | Pemilik                        | Kasir                                                    |
| ---------------- | ------------------------------ | -------------------------------------------------------- |
| Beranda          | Uang masuk, grafik, terlaris   | Pencarian, "Perlu ditangani", antrean kerja. Tanpa omzet |
| Menu             | 9 menu                         | Beranda, Order, Pelanggan, Piutang, Layanan              |
| Detail order     | Koreksi status, batalkan order | Hanya maju ke tahap berikutnya                           |
| Pembayaran       | Catat dan hapus                | Hanya catat                                              |
| Layanan          | Bisa diubah                    | Hanya melihat                                            |
| Piutang          | Bisa diekspor (Pro)            | Melihat dan menagih                                      |
| Order baru, Nota | Sama                           | Sama                                                     |

## Yang sudah baik

- **Akses:** 11 alamat khusus pemilik dan admin mengalihkan kasir ke Beranda. Ekspor laporan dan piutang ditolak server.
- **Cepat:** serah terima cucian (cari, bayar, tandai diambil) 6 tekan. Order baru dengan pelanggan baru dan pembayaran juga 6 tekan, di luar mengetik.
- **Rapi:** tidak ada isi meluber, teks berkontras rendah, tombol terlalu kecil, atau galat di ketiga ukuran.

## Temuan

| No   | Tingkat | Temuan                                                                                                                                                                                                                                                                                                        | Saran                                                                                                                    |
| ---- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| K-01 | Tinggi  | **Petunjuk salah tekan status tersembunyi.** Status berubah dengan satu tekan dan kasir tidak bisa mengembalikannya. Kalimat "Minta pemilik mengoreksinya" hanya ada di dalam lipatan "Riwayat dan pesan WhatsApp".                                                                                           | Tampilkan petunjuknya di luar lipatan, dekat tombol                                                                      |
| K-02 | Tinggi  | **Tidak ada petunjuk untuk membatalkan order atau pembayaran salah catat.** Keduanya khusus pemilik, tetapi layar kasir tidak menyebutkannya sama sekali.                                                                                                                                                     | Satu baris: "Salah status, salah catat bayar, atau perlu batal? Minta pemilik."                                          |
| K-03 | Tinggi  | **Janji WhatsApp keliru saat nomor terputus.** Di bawah tombol tetap tertulis "Tandai selesai langsung mengabari pelanggan lewat WhatsApp". Jika nomor belum tersambung lagi, pesannya dicoba ulang sekitar 21 menit lalu dinyatakan gagal dan harus dikirim ulang dengan tangan. Berlaku juga untuk pemilik. | Saat terputus, tulis "WhatsApp terputus, pelanggan belum akan dikabari". `sendsDoneMessage()` belum melihat status nomor |
| K-04 | Sedang  | **Antrean "Kerjakan berikutnya" tidak terlihat di HP** tanpa menggulir, karena berada di bawah pencarian, jumlah per tahap, dan "Perlu ditangani". Order yang terlambat juga tampil di keduanya.                                                                                                              | Ringkas "Perlu ditangani" untuk kasir di HP menjadi satu baris per hal                                                   |
| K-05 | Sedang  | **Piutang perlu dua tekan di HP.** "Lainnya" milik kasir hanya berisi Piutang dan Layanan. Rancangan menulis Piutang langsung di menu bawah, dan itu belum diikuti.                                                                                                                                           | Ganti "Lainnya" dengan Piutang untuk kasir, dan sediakan Layanan dari Beranda                                            |
| K-06 | Rendah  | Saat langganan habis, layar Order baru memberi tahu kasir bahwa "laporan tetap bisa dilihat", padahal kasir tidak bisa membuka laporan.                                                                                                                                                                       | Bedakan kalimatnya untuk kasir                                                                                           |

### Tambahan dari sisi tampilan

| No   | Temuan                                                                   |
| ---- | ------------------------------------------------------------------------ |
| K-07 | Tab "Selesai" dan "Riwayat" di Order terpotong di HP                     |
| K-08 | Kartu Piutang terlalu tinggi karena tombol "Tagih" memakai baris sendiri |
| K-09 | Tepi kiri halaman bergeser saat pindah menu di laptop                    |
| K-10 | Pemberitahuan menutupi judul dan tombol kembali di HP                    |
| K-11 | Kolom "Minimal" di Layanan berisi "Tanpa" di semua baris                 |

## Perbaikan

| No         | Yang dikerjakan                                                                                                                                    |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| K-01, K-02 | Satu petunjuk di detail order, selalu terlihat: "Salah menekan status, salah mencatat pembayaran, atau order batal? Minta pemilik memperbaikinya." |
| K-03       | Saat terputus: "WhatsApp terputus, jadi pelanggan belum tentu dikabari". Berlaku di detail order, koreksi pemilik, dan konfirmasi massal           |
| K-04       | "Perlu ditangani" untuk kasir di HP menjadi satu baris per hal, seluruh barisnya bisa ditekan                                                      |
| K-05       | Piutang ada di menu bawah, Layanan dibuka dari bagian bawah Beranda                                                                                |
| K-06       | Kalimat kasir tidak lagi menyebut laporan                                                                                                          |
| K-07       | Di HP enam tab terlihat sekaligus, jumlah di atas namanya                                                                                          |
| K-08       | "Tagih" pindah ke sisi kanan, status menjadi teks                                                                                                  |
| K-09       | Semua halaman memakai lebar yang sama                                                                                                              |
| K-10       | Pemberitahuan muncul di bawah bilah atas                                                                                                           |
| K-11       | Kolomnya hanya tampil jika ada layanan yang memakainya                                                                                             |

K-03 dan K-07 sampai K-11 memakai komponen bersama, jadi layar pemilik ikut berubah. Database dan aturan bisnis tidak diubah.

## Keputusan pemilik usaha

1. **Diskon kasir tidak dibatasi.** Kasir bisa memberi diskon sampai 100% tanpa persetujuan. PRD tidak mengaturnya. Batas diskon atau izin pemilik adalah aturan baru, bukan perbaikan tampilan.
2. **Uang yang diterima kasir hari ini.** PRD §6 menyebutnya opsional, dan sekarang tidak ditampilkan. Ini berdekatan dengan C-01 (tutup kas) di [FEATURE_RECOMMENDATIONS.md](FEATURE_RECOMMENDATIONS.md), yang disepakati tidak dikerjakan dulu.
