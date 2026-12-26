# Spesifikasi design system

Dasarnya komponen yang sudah ada di `src/components/ui` (Tailwind 4 dan Radix). Tujuannya **mengurangi** variasi, bukan menambah pustaka baru. Semua nilai menjadi token di `globals.css`; komponen tidak menulis kode warna sendiri.

**Status:** redesign R0 sampai R7 selesai, dan semua komponen di bawah tampil di `/style-guide`. Tema ini menyala di halaman yang memuat elemen `.app-theme`: layar pemilik dan kasir, panel admin, dan halaman status pelanggan. Halaman depan dan halaman masuk punya nilainya sendiri.

## 1. Token warna

| Token                                | Nilai                 | Dipakai untuk                                     |
| ------------------------------------ | --------------------- | ------------------------------------------------- |
| `--background`                       | `#F4F7FB`             | Latar halaman                                     |
| `--card`                             | `#FFFFFF`             | Tabel, kartu, dialog                              |
| `--foreground`                       | `#0F172A`             | Teks utama                                        |
| `--muted-foreground`                 | `#526077`             | Teks pendukung (6,37:1 di putih, 5,93:1 di latar) |
| `--border`                           | `#DCE4EF`             | Pemisah, tepi kartu                               |
| `--input`                            | `#7F8EA3`             | Tepi isian (3,33:1)                               |
| `--primary`                          | `#2563EB`             | Tombol utama, menu aktif                          |
| `--primary-strong`                   | `#1D4ED8`             | Hover, tautan                                     |
| `--selected`                         | `#EAF1FF`             | Baris atau pilihan aktif                          |
| `--sidebar` / `--sidebar-foreground` | `#14264F` / `#C3D0EA` | Menu samping (9,53:1)                             |
| `--destructive`                      | `#B91C1C`             | Batal, hapus, gagal, terlambat                    |

Token lama `--band*`, `--tone-*`, `--brand-accent`, dan `--warning` sudah dihapus.

## 2. Status

Selalu ikon + teks. Kontras semua pasangan ≥ 4,5:1.

| Status cucian | Teks      | Latar                |
| ------------- | --------- | -------------------- |
| Diterima      | `#475569` | `#EEF2F7`            |
| Dicuci        | `#1D4ED8` | `#E3EDFF`            |
| Disetrika     | `#7E22CE` | `#F3E8FF`            |
| Selesai       | `#166534` | `#DCF5E5`            |
| Diambil       | `#334155` | Putih, bergaris tepi |
| Dibatalkan    | `#B91C1C` | `#FDE8E8`            |

**Pembayaran bukan badge**, melainkan teks tanpa latar supaya tidak bersaing dengan status cucian: "Belum bayar" dan "DP, sisa Rp…" amber `#92400E` tebal, "Lunas" abu-abu. **Terlambat** adalah teks merah di kolom estimasi, bukan status baru.

## 3. Tipografi

Plus Jakarta Sans. Tinggi baris 1,5 untuk teks dan 1,2 untuk angka besar.

| Peran                    | Laptop       | HP               | Tebal     |
| ------------------------ | ------------ | ---------------- | --------- |
| Angka utama              | 32           | 28               | 700       |
| Judul halaman            | 24           | 18 di bilah atas | 700       |
| Angka ringkasan, total   | 22           | 20               | 700       |
| Judul bagian             | 16           | 16               | 700       |
| Isi, isian               | 15, isian 16 | 16               | 400       |
| Tabel, tombol, pendukung | 14           | 14               | 400 / 600 |
| Kepala tabel, badge      | 13           | 13               | 600       |

Isian tetap 16 px di HP supaya iOS tidak memperbesar layar. Nominal memakai `tabular-nums` dan rata kanan.

## 4. Jarak, sudut, bayangan

- **Jarak:** 4, 8, 12, 16, 24, 32, 48. Dalam kartu 16 (HP) atau 20 (laptop); antar bagian 16; tepi halaman 16 atau 32.
- **Sudut:** 6 badge, 8 sampai 9 tombol dan isian, 12 kartu dan dialog, 16 lembar bawah.
- **Bayangan:** tidak ada untuk kartu. `--shadow-pop` untuk menu, `--shadow-overlay` untuk drawer dan dialog.
- **Lebar isi:** semua halaman paling lebar 1280 px, jadi tepi kirinya tetap saat pindah menu.

## 5. Tombol

| Varian        | Kapan                                        |
| ------------- | -------------------------------------------- |
| `default`     | Satu tindakan utama per layar atau panel     |
| `outline`     | Tindakan lain                                |
| `ghost`       | Tindakan kecil di dalam baris                |
| `destructive` | Tombol akhir di dialog hapus atau batal saja |

Tinggi 44 px, `lg` 48 px. Di perangkat bertetikus halus boleh 40 px. Varian `accent` dan ukuran `xs`, `sm`, `icon-xs`, `icon-sm` dihapus jika tidak ada pemakainya. Saat memproses, tombol nonaktif dan teksnya berubah ("Menyimpan…"), lebarnya tidak berubah.

## 6. Isian

- Label selalu di atas. Placeholder hanya contoh.
- Kesalahan muncul di bawah isian; fokus pindah ke kesalahan pertama.
- `MoneyInput`: awalan Rp dan pemisah ribuan otomatis.
- `QtyInput`: tombol − dan +, bisa diketik, satuan di dalam. Enter pindah ke isian berikutnya.
- `SearchInput`: satu komponen dengan ikon dan tombol hapus, menggantikan tiga salinan.
- Pilihan sampai 4 buah memakai tombol segmen; lebih dari itu `NativeSelect`.

## 7. Tabel dan daftar

`DataList` menerima satu definisi kolom, lalu tampil sebagai **tabel mulai 1024 px** dan **baris kartu** di bawahnya.

- Kepala tabel 38 px, baris 56 px, garis pemisah tipis, tanpa belang.
- Teks rata kiri, angka rata kanan. Kolom pertama adalah nama pelanggan.
- Satu tautan nyata per baris, supaya keyboard dan "buka di tab baru" tetap bekerja.
- Baris yang drawer-nya terbuka memakai `--selected`.
- Memuat: kerangka 6 baris. Kosong: `EmptyState` di dalam bingkai yang sama.
- Paging memakai satu komponen `Pagination`.

## 8. Kartu

`Card` hanya bingkai: putih, tepi 1 px, sudut 12. `StatStrip` menggantikan `StatCard`: 2 sampai 4 angka dalam satu bingkai, yang bisa ditekan menuju daftar terkait. Tidak ada kartu di dalam kartu.

## 9. Dialog, drawer, dan lembar bawah

| Kebutuhan                               | Laptop              | HP            |
| --------------------------------------- | ------------------- | ------------- |
| Melihat atau mengerjakan satu order     | Drawer kanan 440 px | Halaman penuh |
| Form pendek (pelanggan, layanan, kasir) | Dialog 480 px       | Lembar bawah  |
| Pembayaran                              | Dialog 440 px       | Lembar bawah  |
| Konfirmasi                              | Dialog 400 px       | Dialog        |
| Filter                                  | Popover             | Lembar bawah  |

Semuanya dari satu dasar Radix Dialog, yang sudah mengurus fokus dan tombol Esc. Tombol tutup 44 px. Dialog yang sudah diisi tidak tertutup karena klik luar. Konfirmasi menyebut objek dan akibatnya, dan tombolnya memakai kata kerja, bukan "Ya".

## 10. Navigasi

**Laptop (≥ 1024 px):** menu samping 232 px, dua kelompok: harian (Beranda, Order, Pelanggan, Piutang, Laporan) dan "Kelola usaha" (Layanan, Karyawan, Langganan, Pengaturan). Menu akun di bawah. **Tablet (768 sampai 1023 px):** hanya ikon, 72 px, dengan nama yang tetap terbaca di bawah ikon.
**HP:** 5 tombol: Beranda, Order, **Baru**, Pelanggan, Lainnya. Untuk kasir, "Lainnya" diganti Piutang, dan Layanan dibuka dari bagian bawah Beranda.

"Baru" adalah tautan biasa ke Order baru. Ia hilang saat langganan baca saja atau belum ada layanan.

## 11. Umpan balik

| Kejadian                                          | Bentuk                                                           |
| ------------------------------------------------- | ---------------------------------------------------------------- |
| Perubahan kecil tersimpan                         | Toast 4 detik; di HP di bawah bilah atas                         |
| Pembayaran tersimpan                              | Layar berhasil dengan tindakan lanjutan                          |
| Salah isi                                         | Pesan di isian                                                   |
| Koneksi gagal                                     | Toast, isian tetap ada                                           |
| Masalah yang bertahan (WhatsApp putus, langganan) | Banner di atas isi, paling banyak satu; yang paling berat menang |

## 12. Titik ubah dan gerak

- **Lebar:** 360 (dasar), 640, 768, 1024, 1280. Diuji juga di 390 dan 1440.
- **Durasi:** tekan 100 ms, menu 150 ms, dialog dan drawer 200 ms, paling lama 250 ms.
- Hanya `transform` dan `opacity`. Data tidak pernah menunggu animasi. Daftar tidak dianimasikan.
- `prefers-reduced-motion`: tanpa geseran.

## 13. Pemetaan komponen

| Dulu                                                    | Menjadi                                                                                          |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `StatCard`, `tone.ts`                                   | `StatStrip`                                                                                      |
| `PageHeader` (pita)                                     | `PageHeader` tanpa pita                                                                          |
| `EmptyState` di `page-header.tsx`                       | `ui/empty-state.tsx`                                                                             |
| `Section` di `section.tsx` dan `order-form.tsx`         | Satu `Section`                                                                                   |
| 3 pencarian, 3 paging                                   | `SearchInput`, `Pagination`                                                                      |
| `Table` (hanya style guide) + daftar `<ul>` per halaman | `DataList`                                                                                       |
| `Dialog`                                                | `DialogContent` dengan `variant`: `dialog`, `sheet` (lembar bawah di HP), `drawer` (panel kanan) |
| `PaymentLabel`                                          | `PaymentText`                                                                                    |

`/style-guide` diperbarui lebih dulu, dan komponen baru wajib tampil di sana.

## 14. Temuan audit yang dijawab design system

A-15 (lebar isi, §4), A-18 (tombol chat, bagian 2c proposal), A-22 (satu gaya tab, §6 dan §7), A-30 (warna pembayaran, §2), A-31 dan A-32 (kontras, §1), A-33 (target sentuh, §5), A-34 (komponen ganda, §13).
