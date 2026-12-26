# Rekomendasi fitur

Tidak satu pun di bagian C dikerjakan tanpa persetujuan terpisah. Fitur yang belum ada di kode ditandai jelas sebagai belum ada.

## A. Sudah ada, hanya perlu diperbaiki

| Fitur                         | Perbaikan                                   | Temuan           |
| ----------------------------- | ------------------------------------------- | ---------------- |
| Ubah status satuan dan massal | Peringatan belum lunas, keterangan WhatsApp | A-01, A-02       |
| Pembayaran, DP, kembalian     | Tombol pecahan, layar berhasil              | A-10             |
| Pencarian dan filter order    | Tab, lembar filter, hapus semua             | A-05, A-11, A-21 |
| Piutang                       | Menu sendiri                                | A-16             |
| Ekspor laporan                | Satu tombol Ekspor                          | –                |
| Panduan persiapan             | Pindah ke atas                              | A-28             |
| Isi pesan WhatsApp            | Dilipat, riwayat di tab                     | –                |

## B. Perbaikan alur, tanpa aturan bisnis baru

| ID   | Perbaikan                                                 | Prioritas | Catatan                          |
| ---- | --------------------------------------------------------- | --------- | -------------------------------- |
| B-01 | Enter tidak menyimpan order; isian tidak hilang diam-diam | P0        | UI                               |
| B-02 | Kelompok "Perlu ditangani" dan urutan estimasi            | P0        | Query baca                       |
| B-03 | Cari order dengan nomor HP                                | P0        | Query baca                       |
| B-04 | Drawer detail di laptop                                   | P1        | UI                               |
| B-05 | Tombol chat dan telepon di detail order                   | P1        | UI                               |
| B-06 | Tagih piutang lewat chat berisi teks siap kirim           | P1        | Query baca; bukan pesan otomatis |
| B-07 | Pilih cepat 3 pelanggan yang terakhir order               | P2        | Query baca                       |

## C. Usulan fitur baru (belum ada)

| ID   | Fitur                               | Masalah yang diselesaikan                                                                                                                          | Pengguna         | Manfaat bisnis                             | Kompleksitas                                     | Prioritas                          |
| ---- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------------ | ------------------------------------------------ | ---------------------------------- |
| C-01 | **Tutup kas harian**                | Uang tunai di laci tidak pernah dicocokkan dengan catatan. Laporan sudah menghitung tunai per penerima, tetapi tidak ada jumlah fisik dan selisih. | Kasir, pemilik   | Selisih ketahuan di hari yang sama         | Sedang: tabel baru, layar kasir, laporan         | **Tinggi**                         |
| C-02 | **Urungkan status** beberapa detik  | Kasir tidak bisa memperbaiki salah tekan (A-03) dan pesan terlanjur terkirim                                                                       | Kasir            | Lebih sedikit pesan keliru                 | Sedang: menunda pesan dan mengubah aturan status | **Tinggi**                         |
| C-03 | **Estimasi mengikuti jam buka**     | Janji selesai bisa jatuh saat tutup (A-27)                                                                                                         | Kasir, pelanggan | Janji lebih dipercaya                      | Sedang: jam operasional sekarang teks bebas      | Sedang                             |
| C-04 | **Catatan perubahan untuk pemilik** | Perubahan harga, pembatalan, dan hapus pembayaran sudah tercatat, tetapi hanya terlihat di panel admin LaundryKu                                   | Pemilik          | Mengawasi kasir tanpa bertanya             | Rendah: datanya sudah ada, tinggal layar         | Sedang                             |
| C-05 | **Pengeluaran sederhana**           | Omzet terlihat, tetapi laba tidak                                                                                                                  | Pemilik          | Tahu untung sebenarnya; alasan naik ke Pro | Tinggi: tabel, kategori, laporan                 | Rendah, tunggu permintaan pengguna |

C-04 adalah hasil termurah; C-01 yang paling bernilai untuk pemilik yang tidak selalu di tempat.

**Sudah direncanakan di PRD, jadi bukan usulan baru:** pasang di layar HP (PWA) dan unggah bukti transfer oleh pelanggan. C-05 juga sudah tercatat di PRD §5.2 sebagai rencana setelah MVP.

## Tidak disarankan sekarang

| Ide                  | Alasan                                                                                                                             |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Papan kanban         | Tab per tahap dan pilihan massal sudah menjawabnya, dan geser kartu sulit di HP. PRD mencatatnya sebagai P1; saya sarankan ditunda |
| Stok barang          | Menambah pekerjaan input, belum terbukti dibutuhkan                                                                                |
| Banyak cabang        | Mengubah dasar data; tunggu pelanggan yang memintanya                                                                              |
| Poin atau loyalti    | Belum ada data kebutuhan                                                                                                           |
| Pesan massal promosi | Risiko nomor WhatsApp diblokir                                                                                                     |
