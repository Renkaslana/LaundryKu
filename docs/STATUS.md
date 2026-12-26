# Status LaundryKu

Diperiksa 26 Desember 2026 terhadap [PRD_LaundryKu.md](../PRD_LaundryKu.md), dengan membaca kode, menjalankan semua tes, dan membuka aplikasi di komputer ini. Tidak ada kode yang diubah.

## Ringkasan

- **Alur utama sudah jalan di komputer lokal:** daftar, atur layanan, buat order, bayar, cetak nota, cek status, laporan, langganan, dan panel admin.
- **Dari 14 fitur:** 11 selesai untuk bagian wajib (P0), 2 sebagian (F2 dan F14), 1 belum (F13 PWA).
- **Tes:** 253 lulus, 0 gagal. Lint dan type check bersih.
- **Isolasi data antar-laundry** sudah diterapkan dan dites.
- **Belum siap rilis:** belum pernah di-deploy, dan pengiriman WhatsApp serta email sungguhan belum pernah dicoba.
- **Paling perlu dibereskan:** QRIS dan rekening tidak tampil di nota (B1), dan email pengingat langganan bisa hilang (B2).

## 1. Fitur F1–F14

"Selesai" berarti semua bagian P0 ada di kode. Bagian P1 yang belum ada ditulis di kolom catatan.

| Fitur                 | Status       | Catatan                                                                                                                  | File utama                                                                                                                                                                                                                                                      |
| --------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1 Akun dan login     | **Selesai**  | Batas 5 percobaan login per menit hanya aktif di mode produksi dan belum dites                                           | [auth.ts](../src/server/auth.ts), [register.ts](../src/server/actions/register.ts), [login-form.tsx](../src/components/auth/login-form.tsx), [user-menu.tsx](../src/components/app/user-menu.tsx)                                                               |
| F2 Profil laundry     | **Sebagian** | QRIS dan rekening tampil di halaman status, tetapi **tidak di nota**. Dari format kode nota, hanya awalannya bisa diatur | [settings.ts](../src/server/actions/settings.ts), [settings-forms.tsx](../src/components/app/settings-forms.tsx), [storage.ts](../src/server/storage.ts)                                                                                                        |
| F3 Layanan dan harga  | **Selesai**  |                                                                                                                          | [services.ts](../src/server/actions/services.ts), [services-manager.tsx](../src/components/app/services-manager.tsx)                                                                                                                                            |
| F4 Pelanggan          | **Selesai**  | Halaman detail menampilkan 20 order terakhir                                                                             | [customers.ts](../src/server/actions/customers.ts), [customers-manager.tsx](../src/components/app/customers-manager.tsx), [phone.ts](../src/lib/phone.ts)                                                                                                       |
| F5 Order              | **Selesai**  | Kanban (F5.8, P1) belum ada                                                                                              | [actions/orders.ts](../src/server/actions/orders.ts), [server/orders.ts](../src/server/orders.ts), [order-calc.ts](../src/lib/order-calc.ts), [order-form.tsx](../src/components/app/order-form.tsx), [receipt.ts](../src/server/receipt.ts)                    |
| F6 Status cucian      | **Selesai**  |                                                                                                                          | [order-status.ts](../src/lib/order-status.ts), [order-actions.tsx](../src/components/app/order-actions.tsx)                                                                                                                                                     |
| F7 Halaman cek status | **Selesai**  |                                                                                                                          | [s/[token]/page.tsx](../src/app/s/%5Btoken%5D/page.tsx), [public-order.ts](../src/server/public-order.ts), [proxy.ts](../src/proxy.ts)                                                                                                                          |
| F8 Pembayaran         | **Selesai**  | Unggah bukti transfer oleh pelanggan (F8.6, P1) belum ada                                                                | [payments.ts](../src/server/actions/payments.ts), [payment.ts](../src/lib/payment.ts), [payment-actions.tsx](../src/components/app/payment-actions.tsx)                                                                                                         |
| F9 Dasbor dan laporan | **Selesai**  | Filter kasir dan ekspor khusus Pro dan masa coba                                                                         | [reports.ts](../src/server/reports.ts), [report-export.ts](../src/server/report-export.ts), [report-pdf.tsx](../src/server/report-pdf.tsx), [revenue-chart.tsx](../src/components/app/revenue-chart.tsx)                                                        |
| F10 Karyawan          | **Selesai**  |                                                                                                                          | [actions/staff.ts](../src/server/actions/staff.ts), [server/staff.ts](../src/server/staff.ts), [staff-forms.tsx](../src/components/app/staff-forms.tsx)                                                                                                         |
| F11 Langganan         | **Selesai**  | Ada kelemahan di email pengingat (B2)                                                                                    | [lib/subscription.ts](../src/lib/subscription.ts), [tenant.ts](../src/server/tenant.ts), [plan.ts](../src/server/plan.ts), [actions/subscription.ts](../src/server/actions/subscription.ts), [services/subscription.ts](../src/server/services/subscription.ts) |
| F12 Panel admin       | **Selesai**  | Masuk sebagai owner (impersonate, P1) belum ada                                                                          | [actions/admin.ts](../src/server/actions/admin.ts), [server/admin.ts](../src/server/admin.ts), [app/admin/](../src/app/admin/)                                                                                                                                  |
| F13 PWA               | **Belum**    | Tidak ada manifest, service worker, halaman offline, atau ikon aplikasi                                                  | Tidak ada                                                                                                                                                                                                                                                       |
| F14 Halaman depan     | **Sebagian** | Halamannya jadi. Halaman legal belum ada; testimoni menunggu laundry percontohan                                         | [(marketing)/page.tsx](<../src/app/(marketing)/page.tsx>), [components/marketing/](../src/components/marketing/), [public-plans.ts](../src/server/public-plans.ts)                                                                                              |

WhatsApp (§15) tidak punya nomor F sendiri. Template, antrean, percobaan ulang, jeda kirim, dan pengingat ambil sudah ada di [services/whatsapp/](../src/server/services/whatsapp/), [queue.ts](../src/server/queue.ts), dan [worker.ts](../src/server/worker.ts), tetapi baru dites dengan pengirim tiruan.

## 2. Sprint di §21

Penilaian ini hanya untuk bagian kode. Survei, mockup Figma, moodboard, dan UAT tidak terlihat dari kode, jadi tidak dinilai. Syarat "sudah dicoba di staging" belum terpenuhi di sprint mana pun karena staging belum ada.

| Sprint               | Status             | Yang kurang                                                          |
| -------------------- | ------------------ | -------------------------------------------------------------------- |
| 0 Persiapan          | Selesai            | CI sudah ditulis, tetapi belum pernah jalan karena belum ada commit  |
| 1 Fondasi            | Selesai            |                                                                      |
| 2 Order inti         | Selesai            |                                                                      |
| 3 Pembayaran, nota   | Hampir selesai     | QRIS dan rekening di nota (B1)                                       |
| 4 WhatsApp           | Selesai di kode    | Belum dicoba dengan akun Fonnte sungguhan. WAHA sengaja tidak dibuat |
| 5 Dasbor dan laporan | Selesai            |                                                                      |
| 6 Langganan, admin   | Sebagian           | PWA                                                                  |
| 7 Rilis              | Baru halaman depan | Legal, pengerasan keamanan, deploy, backup, dan laundry percontohan  |

## 3. Lint, type check, dan tes

| Pemeriksaan       | Hasil                                     |
| ----------------- | ----------------------------------------- |
| ESLint            | Lolos, 0 error dan 0 peringatan           |
| Prettier          | Lolos                                     |
| `tsc --noEmit`    | Lolos, 0 error                            |
| Tes unit          | **121 lulus**, 0 gagal (10 file)          |
| Tes integrasi     | **132 lulus**, 0 gagal (9 file)           |
| **Total**         | **253 lulus, 0 gagal**                    |
| Tes browser (e2e) | **Belum ada.** PRD §19 meminta Playwright |

Tes integrasi memakai PostgreSQL dan Redis sungguhan, dengan database tes terpisah.

## 4. Isolasi data antar-laundry (§12.1)

**Sudah diterapkan dan dites.** Saya tidak menemukan celah saat membaca kodenya. Ini bukan pengganti uji keamanan oleh pihak lain.

| Aturan §12.1                                  | Status | Bukti                                                                                                                                    |
| --------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Setiap tabel milik laundry punya `laundryId`  | Ya     | Dijaga [tenant-policy.test.ts](../tests/unit/tenant-policy.test.ts), yang gagal jika ada tabel terlewat                                  |
| Semua akses lewat `tenantDb()`                | Ya     | [db.ts](../src/server/db.ts) dan [tenant-scope.ts](../src/server/tenant-scope.ts); operasi yang tidak dikenal ditolak                    |
| `laundryId` hanya dari sesi server            | Ya     | [tenant.ts](../src/server/tenant.ts)                                                                                                     |
| `prisma` mentah dilarang di luar `src/server` | Ya     | [eslint.config.mjs](../eslint.config.mjs)                                                                                                |
| `adminDb()` hanya untuk super admin           | Ya     | Dites di [auth.test.ts](../tests/integration/auth.test.ts)                                                                               |
| Tes laundry A tidak bisa menyentuh laundry B  | Ya     | [tenant-isolation.test.ts](../tests/integration/tenant-isolation.test.ts), ditambah tes serupa di order, pembayaran, kasir, dan WhatsApp |
| Row Level Security di PostgreSQL (P1)         | Belum  | Tidak ada di migrasi                                                                                                                     |

Lapisan tambahan: database sendiri menolak order yang menunjuk pelanggan, kasir, atau layanan milik laundry lain.

**Yang perlu dijaga:** beberapa file di `src/server` memakai `prisma` mentah karena kebutuhan khusus, seperti akun kasir, pendaftaran, halaman status publik, dan worker. Di sana penyaringan laundry ditulis tangan, jadi perubahan pada file itu perlu ditinjau lebih teliti.

## 5. Bug, bagian yang belum jalan, dan penyimpangan

### Bug dan kekurangan yang ditemukan

| No  | Tingkat | Masalah                                                                                                                                                                                                         | Cara diketahui            |
| --- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| B1  | Sedang  | **QRIS dan rekening tidak ada di nota**, padahal diminta F2. Nota hanya berisi QR ke halaman status. Lihat [receipt.ts](../src/server/receipt.ts)                                                               | Kode dan nota di aplikasi |
| B2  | Sedang  | **Email pengingat langganan bisa hilang.** Pengingat ditandai terkirim sebelum email dikirim. Jika server email gagal, tahap itu tidak diulang. Lihat [subscription.ts](../src/server/services/subscription.ts) | Membaca kode              |
| B3  | Rendah  | **Pendapatan bulanan (MRR) di panel admin terlalu tinggi** untuk pelanggan tahunan. Mereka membayar 10 bulan untuk setahun, tetapi dihitung harga penuh tiap bulan. Lihat [admin.ts](../src/server/admin.ts)    | Membaca kode              |
| B4  | Rendah  | **Pemilik tidak bisa melihat catatan aktivitas penting**, seperti hapus pembayaran dan ubah harga. Datanya tersimpan, tetapi belum ada halamannya. PRD hanya meminta pencatatannya                              | Membaca kode              |
| B5  | Rendah  | **Pesan WhatsApp bisa terkirim dua kali** jika koneksi putus tepat setelah Fonnte menerimanya. Ini batasan Fonnte                                                                                               | Membaca kode              |
| B6  | Rendah  | **Perubahan harga paket oleh admin tidak tercatat** di catatan aktivitas                                                                                                                                        | Membaca kode              |

### Belum dibuat

- PWA (F13).
- Halaman syarat dan ketentuan serta kebijakan privasi (keduanya masih 404).
- Tes browser Playwright.
- Backup database harian, dan penghapusan data laundry yang berhenti (§18).
- Dockerfile untuk web dan worker, staging, serta deploy otomatis.
- Header keamanan, termasuk HSTS.
- Bagian P1: Kanban, unggah bukti transfer oleh pelanggan, impersonate, Row Level Security, dan mode gelap.
- Undo untuk aksi penting (§17.0).

### Belum pernah dicoba

- WhatsApp lewat Fonnte dan email sungguhan. Saat ini pesan hanya dicetak di terminal.
- Printer thermal 58 mm.
- HP fisik. Tampilan HP baru dicoba lewat ukuran layar 360 px di browser.
- Docker Compose dan CI di GitHub.

### Harus dibereskan sebelum online

- Isi pengaturan produksi: `SMTP_URL`, `ENCRYPTION_KEY`, `BILLING_*`, dan `SUPPORT_WHATSAPP`. Kosongkan `WHATSAPP_GATEWAY`.
- Pindahkan gambar dari disk lokal ke penyimpanan permanen.
- Pastikan server depan menimpa `X-Forwarded-For`, karena pembatas percobaan bergantung padanya.
- Kode belum pernah di-commit, jadi belum ada riwayat atau salinan di tempat lain.

### Menyimpang dari PRD

| PRD                               | Sekarang                                                             |
| --------------------------------- | -------------------------------------------------------------------- |
| Next.js 15                        | Next.js 16 (disetujui)                                               |
| Fonnte dan WAHA                   | Fonnte saja (disetujui)                                              |
| Testimoni dan tombol "Lihat Demo" | Tidak dipasang (disetujui)                                           |
| `/harga`                          | Menjadi bagian di halaman depan; PRD membolehkan                     |
| Layanan khusus owner (§14.2)      | Kasir bisa melihat, tidak bisa mengubah; mengikuti §6                |
| Recharts dan TanStack Table       | Grafik dan daftar dibuat sendiri                                     |
| Animasi judul dengan SplitText    | Animasi CSS                                                          |
| Rekening LaundryKu                | Disimpan di file pengaturan, belum bisa diubah dari panel admin      |
| Skema database §13                | Ada beberapa kolom tambahan; rinciannya di [CLAUDE.md](../CLAUDE.md) |

## 6. Tampilan

**Sudah memakai palet dan font §17, bukan tampilan bawaan.** Saya memeriksa halaman masuk, dasbor, dan daftar order yang sedang berjalan, serta [globals.css](../src/app/globals.css).

| Bagian §17             | Kondisi                                                                          |
| ---------------------- | -------------------------------------------------------------------------------- |
| Font Plus Jakarta Sans | Dipakai dan benar-benar termuat di browser                                       |
| Palet                  | Kesembilan warna sesuai PRD, misalnya tombol utama `#2563EB` dan latar `#F8FAFC` |
| Warna status           | Sesuai §17.2, sedikit digelapkan supaya teksnya mudah dibaca                     |
| Sudut membulat         | Dasarnya 12 px; tombol 10 px, sedikit di bawah saran 12–16 px                    |
| Tombol besar           | Tinggi 44 px sesuai aturan                                                       |
| Layar HP 360 px        | Dasbor muat tanpa geser ke samping, dengan menu di bawah                         |
| Tampilan saat memuat   | Ada kerangka abu-abu di aplikasi; panel admin belum punya                        |
| Komponen dasar         | shadcn/ui yang sudah diberi warna dan ukuran LaundryKu                           |
| Belum ada              | Mode gelap (P1), ikon PWA, dan undo                                              |

Halaman depan memakai beberapa warna biru, hijau, dan abu-abu muda bawaan Tailwind sebagai latar bagian. Warnanya masih senada, tetapi tidak ikut berubah jika palet utama diganti.
