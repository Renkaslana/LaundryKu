# Rencana implementasi

**Disetujui pemilik pada 26 Desember 2026:** arah desain (K-1) dan izin mengubah query baca (K-2). Fitur baru C-01 sampai C-05 tidak dikerjakan (K-3).

**Kemajuan:** R0 sampai R7 selesai.

## 1. Keputusan yang dibutuhkan dari Anda

| No  | Keputusan                                                                                                          | Saran                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| K-1 | Arah visual baru: menu navy, tanpa pita biru, tanpa kartu warna-warni                                              | Setuju                                                                          |
| K-2 | Izin mengubah **query baca** untuk 7 kebutuhan di bagian 3. Database, aturan bisnis, dan aksi simpan tidak berubah | Setuju; tanpa ini A-04, A-05, A-06, A-13, dan A-19 tidak bisa diperbaiki tuntas |
| K-3 | Fitur baru C-01 sampai C-05                                                                                        | Putuskan setelah redesign selesai                                               |

## 2. Urutan

| Tahap                                            | Isi                                                                                                         | Bergantung pada | Selesai jika                                                |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | --------------- | ----------------------------------------------------------- |
| **R0. Pengaman**                                 | A-01, A-02, A-07, A-08, A-20, tombol tutup (A-26)                                                           | –               | Salah tekan utama dicegah, tampilan lama masih dipakai      |
| **R1. Fondasi**                                  | Token, `DataList`, `StatStrip`, `Sheet`, `SearchInput`, `QtyInput`, paging, style guide                     | K-1             | Semua komponen tampil di `/style-guide` pada 3 ukuran       |
| **R2. Kerangka**                                 | Menu samping, bilah bawah, kepala halaman, kerangka muat, halaman gagal                                     | R1              | Semua halaman lama masih berfungsi di kerangka baru         |
| **R3. Order**                                    | Daftar, drawer, detail, order baru, pembayaran, nota                                                        | R2, K-2         | Alur order → bayar → nota → diambil lolos untuk kedua peran |
| **R4. Beranda**                                  | Pemilik dan kasir                                                                                           | R3, K-2         | Angka sama dengan sebelum redesign                          |
| **R5. Pelanggan, Piutang, Laporan**              | Tabel dan filter bersama                                                                                    | R1, K-2         | Hasil ekspor tidak berubah                                  |
| **R6. Layanan, Karyawan, Langganan, Pengaturan** | Submenu dan form                                                                                            | R1              | Semua isian lama masih ada                                  |
| **R7. Pembersihan**                              | Hapus komponen dan token lama, perbarui PRD §17 dan `CLAUDE.md`, ambil ulang gambar README dan landing page | R3 sampai R6    | Tidak ada komponen ganda                                    |

R0 didahulukan karena mencegah kerugian dan tidak menunggu keputusan visual. R5 dan R6 boleh ditukar.

## 3. Query baca yang dibutuhkan

| Kebutuhan                                     | Dipakai di           |
| --------------------------------------------- | -------------------- |
| Jumlah dan daftar order lewat estimasi        | Beranda, Order       |
| Beberapa status sekaligus (Berjalan, Riwayat) | Order                |
| Urutan estimasi terdekat                      | Order, Beranda kasir |
| Pencarian order dengan nomor HP               | Order                |
| `doneAt` di baris order                       | Order                |
| Order terakhir dan sisa tagihan per pelanggan | Pelanggan            |
| Nomor HP di daftar piutang                    | Piutang              |

Semua tetap lewat `tenantDb()` dan butuh tes bahwa laundry A tidak melihat data laundry B. Query baru diukur dengan data besar; jika lambat dan ternyata butuh indeks, itu perubahan database dan saya tanyakan dulu.

## 4. Risiko

| Risiko                                                                      | Pencegahan                                                                                           |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Fitur hilang saat layar disusun ulang                                       | Daftar "Dipertahankan" di proposal menjadi daftar periksa setiap tahap                               |
| Kasir melihat data pemilik                                                  | Pemeriksaan server tidak disentuh; uji langsung alamat khusus pemilik sebagai kasir                  |
| Pita biru dan warna lama dipakai panel admin serta halaman status pelanggan | Token lama dipertahankan sampai R7, periksa pemakainya sebelum dihapus                               |
| Drawer dan halaman penuh berbeda isi                                        | Satu komponen isi untuk keduanya                                                                     |
| Tampilan campur selama pengerjaan                                           | Kerjakan di branch terpisah; gabung per tahap yang utuh                                              |
| Peringatan terlalu banyak dan diabaikan                                     | Hanya untuk tindakan yang mengirim pesan massal, menyerahkan barang belum lunas, atau membuang isian |
| Arah baru tidak cocok bagi pengguna                                         | Tunjukkan rancangan ke satu pemilik dan satu kasir sebelum R3                                        |

## 5. Pengujian

**Setiap tahap:** lint, format, tipe, tes unit, tes integrasi, build; tangkapan layar 360, 768, 1024, dan 1440 px untuk kedua peran; kontras, target sentuh, keyboard, dan kurangi gerak.

**Tes baru yang wajib:**

- Tandai diambil saat belum lunas memunculkan peringatan, satuan dan massal.
- Enter di kolom jumlah tidak membuat order.
- Dialog berisi tidak tertutup karena klik luar.
- Pencarian nomor HP hanya menemukan order laundry sendiri.
- Total Beranda, Laporan, dan ekspor sama untuk periode yang sama.

**Uji dengan orang (3 sampai 5 orang):** catat order baru, serahkan cucian yang belum lunas, cari order dari nomor HP, dan lihat uang masuk hari ini. Catat waktu dan salah tekan, pada versi lama dan baru.

## 6. Ukuran keberhasilan

| Ukuran                                             | Sekarang                                        | Target          |
| -------------------------------------------------- | ----------------------------------------------- | --------------- |
| Order pertama terlihat di HP (390×844)             | 468 px                                          | ≤ 220 px        |
| Baris order yang masih berjalan di tampilan awal   | 8 dari 91                                       | Semuanya        |
| Kolom layanan mulai di HP, pelanggan sudah dipilih | 309 px (layar ubah order)                       | ≤ 180 px        |
| Dari bayar tersimpan ke layar cetak nota           | 2 tekan (Nota, Cetak) setelah mencari tombolnya | 1 tekan ke nota |
| Tindakan berisiko tanpa keterangan akibat          | 2 (A-01, A-02)                                  | 0               |
| Gaya kartu yang disalin                            | 25 tempat                                       | 0               |
