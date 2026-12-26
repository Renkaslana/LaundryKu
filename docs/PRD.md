# PRD — LaundryKu

**Aplikasi Manajemen Laundry Berbasis Web dengan Sistem Berlangganan**

| Item | Keterangan |
|---|---|
| Versi dokumen | 1.4 (panel admin, verifikasi dua langkah, dan kabar WhatsApp tanpa Fonnte) |
| Tanggal | 26 Desember 2026 |
| Pemilik produk | M. Fahren Andrean Rangkuti (23215030) |
| Anggota tim | Zaky Fawwaz Mubarok (23215031) |
| Status | Draf untuk pengembangan MVP |
| Domain rencana | laundryku.id (cek ketersediaan) |

---

## Daftar Isi

1. [Ringkasan Produk](#1-ringkasan-produk)
2. [Latar Belakang & Masalah](#2-latar-belakang--masalah)
3. [Tujuan & Ukuran Keberhasilan](#3-tujuan--ukuran-keberhasilan)
4. [Target Pengguna & Persona](#4-target-pengguna--persona)
5. [Ruang Lingkup](#5-ruang-lingkup)
6. [Peran & Hak Akses](#6-peran--hak-akses)
7. [Alur Pengguna Utama](#7-alur-pengguna-utama)
8. [Kebutuhan Fungsional (Fitur)](#8-kebutuhan-fungsional-fitur)
9. [Kebutuhan Non-Fungsional](#9-kebutuhan-non-fungsional)
10. [Model Bisnis & Paket](#10-model-bisnis--paket)
11. [Tech Stack](#11-tech-stack)
12. [Arsitektur Sistem](#12-arsitektur-sistem)
13. [Desain Database](#13-desain-database)
14. [Daftar Halaman & Routing](#14-daftar-halaman--routing)
15. [Notifikasi WhatsApp](#15-notifikasi-whatsapp)
16. [Landing Page (Cinematic)](#16-landing-page-cinematic)
17. [Desain UI/UX](#17-desain-uiux)
18. [Keamanan & Privasi Data](#18-keamanan--privasi-data)
19. [Pengujian](#19-pengujian)
20. [Deployment & DevOps](#20-deployment--devops)
21. [Roadmap & Sprint](#21-roadmap--sprint)
22. [Risiko & Mitigasi](#22-risiko--mitigasi)
23. [Pertanyaan Terbuka](#23-pertanyaan-terbuka)
24. [Lampiran: Glosarium](#24-lampiran-glosarium)

---

## 1. Ringkasan Produk

**LaundryKu** adalah aplikasi web (PWA) berbasis langganan (SaaS, B2B) untuk **pemilik usaha laundry kiloan**. Aplikasi ini menggantikan nota tulisan tangan dan WhatsApp manual dengan:

- pencatatan order dan hitung biaya otomatis,
- nota digital,
- pelacakan status cucian,
- notifikasi WhatsApp otomatis ke pelanggan,
- halaman cek status untuk pelanggan tanpa login,
- pencatatan pembayaran dan piutang,
- laporan omzet yang bisa dipantau dari HP.

**Yang dijual:** layanan aplikasi kepada pemilik laundry, bukan jasa cuci. Pelanggan laundry memakai fitur pelanggan secara gratis.

**Nilai utama (value proposition):**
> "Uang tidak bocor, pelanggan selalu tahu kabar cuciannya, dan pemilik bisa memantau usaha dari mana saja, cukup Rp50 ribu per bulan."

---

## 2. Latar Belakang & Masalah

| # | Masalah | Dampak |
|---|---|---|
| P1 | Nota tulisan tangan mudah hilang dan salah hitung | Kerugian, komplain pelanggan |
| P2 | Pemilik tidak bisa mengontrol uang masuk saat tidak di toko | Kebocoran pendapatan |
| P3 | Omzet dan piutang tidak tercatat jelas | Keputusan usaha berdasarkan perkiraan |
| P4 | Mengabari pelanggan satu per satu dan sering ditanya "sudah selesai?" | Waktu habis untuk chat |
| P5 | Cucian lama tidak diambil | Rak penuh, uang tertahan |

**Pesaing utama:** cara manual (buku nota + WA pribadi). Aplikasi kasir laundry lain umumnya ditujukan untuk usaha yang lebih besar atau dijual putus dengan harga lebih mahal.

---

## 3. Tujuan & Ukuran Keberhasilan

### Tujuan produk
1. Laundry bisa mencatat order **kurang dari 60 detik per transaksi**.
2. Pelanggan otomatis mendapat kabar status tanpa pemilik mengetik pesan.
3. Pemilik bisa melihat omzet harian dan bulanan secara akurat dari HP.

### Metrik keberhasilan (5 bulan pertama)

| Metrik | Target |
|---|---|
| Laundry aktif berlangganan | 14 laundry (bulan ke-5) |
| Konversi trial → berbayar | ≥ 60% |
| Churn bulanan | ≤ 10% |
| Waktu input 1 order | ≤ 60 detik |
| Tingkat keberhasilan kirim WA | ≥ 95% |
| Uptime aplikasi | ≥ 99% |
| Kepuasan pemilik (survei 1–5) | ≥ 4 |

---

## 4. Target Pengguna & Persona

**Segmen utama:** laundry kiloan di Kota Tegal yang **punya karyawan** atau melayani ±30 order/hari ke atas, dimulai dari sekitar Universitas Harkat Negeri.

### Persona 1 — Bu Sari (Pemilik)
- 38 tahun, punya 1 outlet dengan 2 karyawan.
- Sering tidak di toko dan ingin tahu omzet serta uang masuk.
- Memakai HP Android dan WhatsApp setiap hari.
- **Kebutuhan:** kontrol keuangan, laporan simpel, tidak ribet.

### Persona 2 — Dimas (Kasir/Karyawan)
- 22 tahun, mencatat order dan menimbang cucian.
- **Kebutuhan:** input cepat, tombol besar, mudah dipahami.

### Persona 3 — Rina (Pelanggan laundry, mahasiswi)
- Tinggal di kos, mencuci 2 kali seminggu.
- **Kebutuhan:** tahu kapan cucian selesai dan berapa tagihannya, tanpa harus chat.

### Persona 4 — Admin LaundryKu (tim)
- Mengelola laundry yang berlangganan dan mengonfirmasi pembayaran langganan.

---

## 5. Ruang Lingkup

### 5.1 Termasuk MVP (wajib jadi)
1. Autentikasi & multi-peran
2. Pengaturan profil laundry (nama, alamat, logo, QRIS, rekening, template pesan)
3. Layanan & harga
4. Data pelanggan
5. Order + hitung otomatis + nota (cetak/WA)
6. Pelacakan status cucian
7. Notifikasi WhatsApp otomatis
8. Halaman cek status pelanggan (link/QR, tanpa login)
9. Pembayaran: tunai/QRIS/transfer, DP, piutang
10. Dasbor & laporan (ekspor PDF/Excel)
11. Manajemen karyawan
12. Sistem langganan (trial, aktif, habis, mode baca saja)
13. Panel admin LaundryKu
14. PWA (bisa dipasang di layar HP)
15. Landing page promosi

### 5.2 Di luar MVP (rencana pengembangan)
- Payment gateway otomatis (Midtrans/Xendit) untuk langganan dan tagihan pelanggan
- WhatsApp Business API resmi
- Chatbot cek status ("cek LD0123")
- Poin/member pelanggan
- Antar-jemput cucian
- Multi-cabang dalam satu akun
- Pencatatan pengeluaran dan laporan laba
- Aplikasi Android native
- Mode offline penuh

### 5.3 Bukan tujuan (non-goals)
- Aplikasi untuk pelanggan umum mencari laundry (marketplace)
- Menampung atau memproses uang pelanggan laundry
- Chatbot AI yang membalas semua chat

---

## 6. Peran & Hak Akses

| Fitur | Admin LaundryKu | Owner | Kasir | Pelanggan |
|---|:-:|:-:|:-:|:-:|
| Kelola daftar laundry & langganan | ✅ | – | – | – |
| Konfirmasi pembayaran langganan | ✅ | – | – | – |
| Profil laundry, QRIS, template pesan | – | ✅ | – | – |
| Kelola layanan & harga | – | ✅ | 👁️ | – |
| Kelola karyawan | – | ✅ | – | – |
| Data pelanggan | – | ✅ | ✅ | – |
| Buat & ubah order | – | ✅ | ✅ | – |
| Hapus/batalkan order | – | ✅ | ❌ (minta owner) | – |
| Ubah status cucian | – | ✅ | ✅ | – |
| Catat pembayaran | – | ✅ | ✅ | – |
| Lihat laporan omzet | ✅ (agregat) | ✅ | ❌ (hanya hari ini, opsional) | – |
| Cek status cucian | – | – | – | ✅ (via link) |

👁️ = lihat saja.

---

## 7. Alur Pengguna Utama

### 7.1 Pendaftaran laundry (onboarding)
```
Landing page → Daftar (nama laundry, nama pemilik, no. WA, email, password)
→ Verifikasi email → Trial 30 hari aktif, dihitung sejak verifikasi
  (belum diverifikasi: nomor dan email boleh dipakai mendaftar lagi)
→ Wizard setup: profil → layanan & harga → upload QRIS
  (WhatsApp otomatis opsional, dipasang di Pengaturan)
→ Dasbor
```

### 7.2 Alur order (inti aplikasi)
```
Pelanggan datang
→ Kasir: "Order Baru" → cari/tambah pelanggan (nama + no. WA)
→ Pilih layanan + isi berat/jumlah → total otomatis → pilih bayar sekarang / nanti / DP
→ Simpan → nota (cetak/WA) → WA "Order diterima" terkirim otomatis
→ Status: Diterima → Dicuci → Disetrika → Selesai
→ Saat "Selesai": WA "Siap diambil + tagihan" terkirim otomatis
  (tanpa Fonnte: tombol "Kabari" membuka WhatsApp dengan pesan terisi, kasir menekan kirim)
→ Pelanggan datang → catat pembayaran → status "Diambil"
```

### 7.3 Status cucian (state machine)

```
DITERIMA → DICUCI → DISETRIKA → SELESAI → DIAMBIL
    \________________________________________/
                    DIBATALKAN (hanya owner)
```

- Status hanya maju satu langkah, kecuali owner mengoreksi.
- "Disetrika" bisa dilewati untuk layanan cuci kering saja.
- Setiap perubahan dicatat di `order_status_logs` (siapa, kapan).

### 7.4 Status pembayaran
`BELUM_BAYAR` → `DP` → `LUNAS`

- Pembayaran bisa dicatat beberapa kali (cicilan).
- Status dihitung dari total pembayaran dibanding total order.

### 7.5 Pengingat otomatis
- Status "Selesai" lebih dari 3 hari dan belum diambil → WA pengingat (maksimal 2 kali, jeda 3 hari).

### 7.6 Langganan
```
Trial 30 hari → H-7 & H-3: WA pengingat ke owner
→ Owner pilih paket & transfer/QRIS ke rekening LaundryKu + upload bukti
→ Admin konfirmasi → masa aktif +30 hari
→ Jika habis: mode BACA SAJA (data aman, laporan bisa dilihat, tidak bisa input order baru)
→ Grace period 3 hari sebelum mode baca saja
```

---

## 8. Kebutuhan Fungsional (Fitur)

Prioritas: **P0** = wajib MVP, **P1** = penting dan diusahakan masuk MVP, **P2** = setelah MVP.

### F1. Autentikasi & Akun — P0
| ID | Kebutuhan |
|---|---|
| F1.1 | Daftar laundry baru (owner) dengan email + password |
| F1.2 | Login email/no. WA + password; "ingat saya" |
| F1.3 | Lupa password via email |
| F1.4 | Owner bisa menambah akun kasir (nama, email/username, password) |
| F1.5 | Logout dari semua perangkat |
| F1.6 | Rate limit login (5 percobaan/menit) |

**Kriteria penerimaan:** kasir tidak bisa membuka halaman laporan bulanan dan pengaturan. Akun dari laundry A tidak bisa mengakses data laundry B.

### F2. Profil Laundry — P0
- Nama, alamat, no. WA, logo, jam operasional
- Upload gambar **QRIS milik laundry** dan info rekening (tampil di nota & halaman status)
- Pengaturan nota: footer, syarat (mis. "cucian >30 hari bukan tanggung jawab kami")
- Template pesan WA (lihat §15)
- Format kode nota (default `LD-YYMM-0001`)

### F3. Layanan & Harga — P0
| Field | Contoh |
|---|---|
| Nama layanan | Cuci Kering Setrika |
| Satuan | kg / pcs / pasang / meter |
| Harga per satuan | 7.000 |
| Durasi (jam) | 72 (reguler), 24 (ekspres) |
| Minimal order | 2 kg |
| Status aktif | ya/tidak |

- Satu order bisa berisi **beberapa layanan** (mis. 3,5 kg kiloan + 1 bed cover).
- Harga di order disimpan sebagai snapshot, jadi perubahan harga tidak mengubah order lama.

### F4. Pelanggan — P0
- Nama, no. WA (dinormalisasi ke format 62xxx), alamat (opsional), catatan
- Pencarian cepat berdasarkan nama/no. WA (autocomplete saat buat order)
- Riwayat order dan total belanja per pelanggan
- Penanda "jangan kirim WA" (opt-out)

### F5. Order — P0
| ID | Kebutuhan |
|---|---|
| F5.1 | Buat order: pelanggan, item layanan, berat/qty, catatan (mis. "luntur, pisahkan") |
| F5.2 | Hitung otomatis: subtotal per item, diskon (nominal/persen), total |
| F5.3 | Estimasi selesai otomatis dari durasi layanan terlama |
| F5.4 | Kode nota unik per laundry + token acak untuk link status |
| F5.5 | Nota: cetak printer thermal 58 mm, unduh PDF, kirim via WA |
| F5.6 | Daftar order dengan filter: status, tanggal, status bayar; pencarian kode/nama |
| F5.7 | Edit order (sebelum status Selesai); batal order hanya oleh owner + alasan |
| F5.8 | Tampilan "Kanban" status (opsional P1) untuk melihat cucian per tahap |

**Kriteria penerimaan:** order 3,5 kg × Rp7.000 = Rp24.500 tepat. Pembulatan berat mengikuti pengaturan laundry (mis. per 0,1 kg).

### F6. Status Cucian — P0
- Ubah status satu klik, atau massal (pilih banyak order → "Tandai Selesai")
- Log perubahan status (user + waktu)
- Pemicu notifikasi WA untuk status tertentu

### F7. Halaman Cek Status Pelanggan — P0
- URL: `laundryku.id/s/{token}` (token acak 10–12 karakter, tidak bisa ditebak)
- Menampilkan: nama laundry, kode nota, item, total, status pembayaran, **progres status (timeline)**, estimasi selesai, QRIS & rekening laundry, tombol WA ke laundry
- Tanpa login; data pelanggan ditampilkan sebagian (mis. "Ri***")
- QR code menuju link ini tercetak di nota

### F8. Pembayaran — P0
| ID | Kebutuhan |
|---|---|
| F8.1 | Metode: tunai, QRIS (milik laundry), transfer |
| F8.2 | Tunai: input uang diterima → kembalian otomatis |
| F8.3 | Pembayaran bisa dicatat berkali-kali (DP lalu pelunasan) |
| F8.4 | Status bayar otomatis: Belum Bayar / DP / Lunas |
| F8.5 | Daftar piutang (order belum lunas) dengan total |
| F8.6 | Pelanggan bisa unggah bukti transfer di halaman status (P1), lalu kasir konfirmasi |

> **Penting:** LaundryKu **tidak menampung uang**. Semua dana masuk langsung ke QRIS/rekening laundry. Aplikasi hanya mencatat.

### F9. Dasbor & Laporan — P0
**Dasbor (owner):**
- Omzet hari ini / minggu ini / bulan ini (berdasarkan pembayaran diterima)
- Jumlah order masuk hari ini
- Cucian per status (diproses, selesai belum diambil)
- Total piutang
- Grafik omzet 30 hari terakhir
- Layanan terlaris

**Laporan:**
- Laporan transaksi per periode (filter tanggal, kasir, metode bayar)
- Rekap per metode bayar (tunai vs QRIS vs transfer), berguna untuk mencocokkan uang di laci
- Laporan piutang
- Ekspor **PDF dan Excel**

### F10. Karyawan — P0
- Owner menambah/menonaktifkan kasir
- Riwayat aktivitas per kasir (order dibuat, pembayaran dicatat)

### F11. Langganan — P0
- Status langganan tampil di dasbor (sisa hari)
- Halaman "Perpanjang": pilih paket → instruksi bayar ke rekening/QRIS LaundryKu → upload bukti
- Middleware `EnsureSubscriptionActive`: jika habis → mode baca saja
- Pengingat H-7, H-3, H-0 via WA dan email ke owner

### F12. Panel Admin LaundryKu — P0
- Daftar laundry: status, paket, tanggal berakhir, jumlah order bulan ini
- Konfirmasi/tolak bukti bayar langganan → otomatis memperpanjang masa aktif
- Perpanjang/nonaktifkan manual, beri trial tambahan
- Ringkasan: yang perlu ditangani, uang masuk bulan ini, jumlah berlangganan, masa coba, habis, dan berhenti. Pendaftar yang belum verifikasi email tidak dihitung
- Setiap aksi menunjukkan "sekarang → menjadi" sebelum disimpan; menonaktifkan wajib beralasan dan pemiliknya dikirimi email
- Perubahan paket dikonfirmasi dan tercatat; minimal satu paket harus bisa dipilih
- Verifikasi dua langkah (aplikasi autentikator + kode cadangan) untuk akun admin
- Impersonate (login sebagai owner untuk bantuan teknis, tercatat di log), P1

### F13. PWA — P0
- `manifest.json`, ikon, splash; bisa "Tambahkan ke layar utama"
- Service worker: cache aset statis, halaman offline sederhana ("Koneksi terputus")
- (P2) Antrean order offline yang disinkronkan saat online

### F14. Landing Page — P0
Lihat §16.

---

## 9. Kebutuhan Non-Fungsional

| Aspek | Kebutuhan |
|---|---|
| Performa | Halaman utama aplikasi < 2 detik di 4G; form order responsif di HP low-end (RAM 3 GB) |
| Ketersediaan | Uptime ≥ 99%; backup database harian |
| Skalabilitas | Mendukung ≥ 100 laundry dan ≥ 50.000 order/bulan di 1 VPS 2 vCPU/4 GB |
| Responsif | Mobile-first; layar 360 px hingga desktop |
| Aksesibilitas | Kontras cukup, tombol minimal 44 px, ukuran font dasar 16 px |
| Bahasa | Bahasa Indonesia; format Rupiah `Rp24.500`, tanggal `26 Des 2026`, zona waktu WIB |
| Keamanan | Lihat §18 |
| Browser | Chrome Android 100+, Chrome/Edge desktop, Safari iOS 16+ |

---

## 10. Model Bisnis & Paket

| Paket | Harga | Isi |
|---|---|---|
| **Trial** | Gratis 30 hari | Semua fitur Pro |
| **Basic** | Rp50.000/bulan | 1 outlet, 2 akun kasir, notifikasi WA, laporan dasar |
| **Pro** | Rp100.000/bulan | Akun kasir tak terbatas, laporan lengkap + ekspor, pengingat otomatis, bukti transfer pelanggan |
| **Setup** | Rp250.000 (sekali) | Instalasi, input harga, hubungkan WA, pelatihan karyawan |

- Diskon tahunan: bayar 10 bulan dapat 12 (P1).
- Promo awal: 3 laundry percontohan gratis 1 bulan + gratis setup.

Fitur per paket diatur lewat tabel `plans.features` (JSON), jadi mudah diubah tanpa ubah kode.

---

## 11. Tech Stack

### 11.1 Ringkasan

| Lapisan | Teknologi | Alasan |
|---|---|---|
| Bahasa | **TypeScript** (strict) | Satu bahasa di frontend & backend, aman dari salah tipe |
| Framework | **Next.js 15 (App Router)** + React 19 | Server Components, Server Actions, routing & API dalam satu project |
| Runtime | Node.js 22 LTS | Versi LTS stabil |
| Package manager | pnpm | Cepat, hemat disk |
| Styling | **Tailwind CSS 4** | Mobile-first, konsisten dengan arah desain §17 |
| Komponen UI | **shadcn/ui** (Radix UI) + Lucide icons | Elegan, aksesibel, bisa dikustom penuh |
| Animasi aplikasi | **Motion** (Framer Motion) | Transisi halus, micro-interaction, layout animation |
| Animasi landing | **GSAP + ScrollTrigger** + **Lenis** | Efek cinematic saat scroll |
| Form & validasi | React Hook Form + **Zod** | Validasi sama di client & server |
| State server/cache | TanStack Query (bagian yang butuh refresh otomatis, mis. daftar order) | Data selalu segar tanpa reload |
| Tabel | TanStack Table | Filter, sort, paginasi daftar order & laporan |
| Grafik | Recharts (via shadcn/ui Charts) | Grafik dasbor yang rapi |
| Toast & dialog | Sonner + shadcn Dialog/Drawer | Umpan balik "Tersimpan ✓", drawer di HP |
| Database | **PostgreSQL 16** | Andal, mendukung Row Level Security |
| ORM | **Prisma** (alternatif: Drizzle) | Schema jelas, migrasi mudah, type-safe |
| Auth | **Better Auth** (email + password, sesi, reset password) | Gratis, self-hosted, ada dukungan organisasi & role |
| Role & izin | Kolom `role` + helper `requireRole()` di server | Owner/kasir/super_admin |
| Multi-tenant | Prisma Client Extension yang menyuntik `laundryId` + (opsional) PostgreSQL RLS | Lihat §12.1 |
| Queue & job | **BullMQ + Redis** (worker Node terpisah) | Kirim WA di background, retry otomatis |
| Jadwal (cron) | BullMQ repeatable jobs (di worker) | Pengingat, cek langganan, backup |
| PDF | @react-pdf/renderer | Nota & laporan PDF |
| Excel | ExcelJS | Ekspor laporan |
| QR code | `qrcode` | QR link status di nota |
| Upload file | Penyimpanan S3-compatible (Cloudflare R2 / MinIO) + `sharp` untuk kompres | Logo, QRIS, bukti transfer |
| Email | Resend / SMTP (Nodemailer) + React Email | Reset password, pengingat langganan |
| WA Gateway | **Fonnte** / Wablas (MVP), atau **WAHA** self-hosted | Kirim pesan dari nomor WA laundry |
| Cetak thermal | CSS print 58 mm (+ Web Bluetooth, P1) | Cetak nota dari browser |
| PWA | **Serwist** (`@serwist/next`) | Bisa dipasang di HP, cache aset |
| Tanggal & uang | date-fns (+ zona WIB), `Intl.NumberFormat('id-ID')` | Format Rupiah & tanggal Indonesia |
| Log aktivitas | Tabel `activity_logs` buatan sendiri | Audit siapa mengubah apa |
| Testing | **Vitest** (unit & integrasi) + **Playwright** (E2E) | Uji logika & alur penting |
| Kualitas kode | ESLint + Prettier + `tsc --noEmit` | Konsisten & bebas error tipe |
| Error tracking | Sentry (free tier) | Memantau error produksi |
| Deploy | **VPS + Docker Compose** (web, worker, Postgres, Redis), dikelola dengan **Coolify** (opsional) | Satu server murah, worker bisa selalu menyala |
| SSL | Let's Encrypt (otomatis via Coolify/Caddy) | Gratis |
| CI/CD | GitHub Actions | Lint, test, build image, deploy |
| Desain | Figma | Mockup & prototipe |
| Manajemen proyek | GitHub Projects / Trello | Sprint board |

### 11.2 Kenapa Next.js?
- Tampilan **elegan dan smooth** lebih mudah dicapai dengan ekosistem React (shadcn/ui, Motion).
- Landing page cinematic dan aplikasi berada dalam **satu codebase**.
- Server Actions memungkinkan form langsung memanggil logika server tanpa membuat REST API terpisah.
- Kalau nanti butuh aplikasi Android, logika bisnis bisa dibuka lewat Route Handlers (`/api/*`).

**Konsekuensi yang harus diperhatikan:**
- Isolasi data antar-laundry **tidak otomatis**, harus dipasang lewat lapisan data terpusat (§12.1).
- Antrean WA & cron butuh **proses worker yang selalu hidup**. Karena itu deploy di VPS, bukan hanya serverless.

### 11.3 Alternatif yang bisa dipilih
| Kebutuhan | Pilihan A (disarankan) | Pilihan B |
|---|---|---|
| ORM | Prisma | Drizzle ORM |
| Auth | Better Auth | Auth.js (NextAuth) / Clerk (berbayar setelah batas gratis) |
| Database terkelola | Postgres di VPS | Neon / Supabase |
| Queue | BullMQ + Redis | Inngest / Trigger.dev (tanpa kelola Redis) |
| Hosting web | VPS + Coolify | Vercel (web) + Railway/VPS kecil (worker) |
| WA | Fonnte (berbayar, mudah) | WAHA self-hosted (gratis, perlu kelola server) |

---

## 12. Arsitektur Sistem

```
                 ┌──────────────────────────────┐
  Pemilik/Kasir  │  Browser / PWA (HP, laptop)  │   Pelanggan → /s/{token}
                 └──────────────┬───────────────┘
                                │ HTTPS
                       ┌────────▼────────┐
                       │ Reverse proxy    │  (Caddy/Traefik via Coolify, SSL)
                       └────────┬────────┘
                       ┌────────▼─────────────────────┐
                       │ Next.js (web container)       │
                       │  - Server Components / Actions│
                       │  - Better Auth, middleware     │
                       │  - Data layer: tenantDb()      │
                       └──┬───────────────┬────────────┘
                          │ Prisma        │ queue.add()
                 ┌────────▼───┐     ┌─────▼──────┐
                 │ PostgreSQL │     │   Redis    │
                 └────────▲───┘     └─────┬──────┘
                          │               │
                       ┌──┴───────────────▼──┐        ┌──────────────┐
                       │ Worker (Node, BullMQ)│──────▶│ WA Gateway    │──▶ WhatsApp pelanggan
                       │ - kirim WA + retry   │       │ (Fonnte/WAHA) │
                       │ - job terjadwal      │       └──────────────┘
                       └──────────────────────┘
        File upload → S3-compatible storage (R2/MinIO)
```

### 12.1 Multi-tenancy
- **Single database, shared schema.** Setiap tabel milik laundry punya kolom `laundryId`.
- **Semua akses data lewat satu pintu:** fungsi `tenantDb(laundryId)` (Prisma Client Extension) yang otomatis menambahkan `where: { laundryId }` pada query dan mengisi `laundryId` saat `create`.
- `laundryId` selalu diambil dari **sesi di server**, tidak pernah dari input/form/URL.
- Dilarang memanggil `prisma` mentah di luar folder `src/server/` (ditegakkan dengan aturan ESLint `no-restricted-imports`).
- Panel admin memakai `adminDb()` terpisah yang hanya bisa dipanggil `requireRole('super_admin')`.
- Lapisan pengaman kedua (P1): **PostgreSQL Row Level Security** dengan `SET app.laundry_id` per transaksi.
- **Wajib ada test** yang memastikan user laundry A tidak bisa membaca/mengubah data laundry B (lihat §19).

### 12.2 Struktur folder (disarankan)
```
apps/ (atau root, jika tidak pakai monorepo)
src/
  app/
    (marketing)/            # landing page, harga, legal
    (auth)/masuk, daftar, lupa-password
    s/[token]/              # halaman cek status pelanggan (publik)
    app/                    # aplikasi owner/kasir (dilindungi auth)
      page.tsx              # dasbor
      orders/ customers/ services/ reports/ staff/ settings/ subscription/ onboarding/
    admin/                  # panel admin LaundryKu
    api/                    # route handlers (webhook WA, auth, unduh PDF/Excel)
  components/
    ui/                     # shadcn/ui
    app/ marketing/         # komponen per area
  server/
    db.ts                   # prisma client + tenantDb() + adminDb()
    auth.ts                 # Better Auth config, getSession(), requireRole()
    actions/                # server actions: createOrder, recordPayment, changeOrderStatus ...
    services/whatsapp/      # WhatsAppGateway (interface), fonnte.ts, waha.ts, fake.ts
    queue.ts                # definisi queue BullMQ
  lib/                      # money.ts, phone.ts, invoice-number.ts, zod schemas, utils
  worker/
    index.ts                # proses worker: job WA + job terjadwal
prisma/
  schema.prisma  migrations/  seed.ts
tests/
  unit/ integration/ e2e/
docker-compose.yml  Dockerfile  Dockerfile.worker
```

---

## 13. Desain Database

### 13.1 ERD ringkas
```
plans 1─* subscriptions *─1 laundries 1─* users
                               │
         ┌──────────┬──────────┼──────────────┬──────────────┐
      services   customers   orders        wa_devices    settings
                     │        │ 1─* order_items *─1 services
                     └──1─*───┤ 1─* payments
                              │ 1─* order_status_logs
                              └ 1─* notifications
subscription_payments *─1 subscriptions
```

### 13.2 Tabel & kolom

**laundries**
| Kolom | Tipe | Catatan |
|---|---|---|
| id | bigint PK | |
| name | varchar(100) | |
| slug | varchar(120) unique | |
| owner_name | varchar(100) | |
| phone | varchar(20) | format 62xxx |
| email | varchar(150) | |
| address | text null | |
| logo_path | varchar null | |
| qris_path | varchar null | gambar QRIS milik laundry |
| bank_name, bank_account_name, bank_account_number | varchar null | |
| invoice_prefix | varchar(10) default 'LD' | |
| weight_rounding | decimal(3,2) default 0.10 | |
| receipt_footer | text null | |
| status | enum(active, suspended) | |
| timestamps, softDeletes | | |

**users**
| Kolom | Tipe | Catatan |
|---|---|---|
| id | bigint PK | |
| laundry_id | FK null | null untuk admin LaundryKu |
| name, email (unique), phone | | |
| password | varchar | hash bcrypt/argon2 |
| role | enum(super_admin, owner, cashier) | dicek di server lewat `requireRole()` |
| is_active | bool | |
| last_login_at | timestamp null | |

**plans**
| id | code (basic/pro) | name | price_monthly | features (json) | max_cashiers | is_active |

**subscriptions**
| id | laundry_id | plan_id | status enum(trial, active, grace, expired, cancelled) | starts_at | ends_at | trial_ends_at | timestamps |

**subscription_payments**
| id | subscription_id | amount | months | method | proof_path | status enum(pending, approved, rejected) | reviewed_by | reviewed_at | note |

**services**
| id | laundry_id | name | unit enum(kg, pcs, pair, meter) | price decimal(12,2) | duration_hours int | min_qty decimal | is_active | sort_order |

**customers**
| id | laundry_id | name | phone | address null | notes null | wa_opt_out bool | timestamps |
Index: `(laundry_id, phone)` unique.

**orders**
| Kolom | Tipe | Catatan |
|---|---|---|
| id | bigint PK | |
| laundry_id | FK | index |
| customer_id | FK | |
| code | varchar(30) | unique per laundry, mis. LD-2612-0007 |
| public_token | char(12) unique | untuk /s/{token} |
| status | enum(received, washing, ironing, done, picked_up, cancelled) | |
| payment_status | enum(unpaid, partial, paid) | dihitung ulang tiap ada pembayaran |
| subtotal, discount, total | decimal(12,2) | |
| paid_amount | decimal(12,2) | cache total pembayaran |
| notes | text null | |
| estimated_done_at | datetime | |
| done_at, picked_up_at, cancelled_at | datetime null | |
| cancel_reason | text null | |
| reminder_count | tinyint default 0 | |
| created_by | FK users | |
| timestamps, softDeletes | | |
Index: `(laundry_id, status)`, `(laundry_id, created_at)`.

**order_items**
| id | order_id | service_id | service_name (snapshot) | unit | qty decimal(8,2) | price (snapshot) | subtotal |

**payments**
| id | laundry_id | order_id | amount | method enum(cash, qris, transfer) | cash_received null | change null | proof_path null | received_by FK users | paid_at |

**order_status_logs**
| id | order_id | from_status | to_status | changed_by | created_at |

**wa_devices** (koneksi WhatsApp laundry)
| id | laundry_id | provider (fonnte/waha) | device_token (encrypted) | phone | status (connected/disconnected) | last_checked_at |

**message_templates**
| id | laundry_id | event enum(order_received, order_done, pickup_reminder, payment_received) | body text | is_active |

**notifications** (log WA)
| id | laundry_id | order_id null | customer_phone | event | body | status enum(queued, sent, failed) | provider_message_id | error null | attempts | sent_at |

**activity_logs**
| id | laundry_id | user_id | action (mis. order.cancelled) | subject_type | subject_id | changes (jsonb) | created_at |

**plan_logs** (riwayat perubahan paket, tanpa laundry)
| id | plan_id | user_id | changes (jsonb) | created_at |

**sessions, accounts, verifications, two_factors**: tabel bawaan Better Auth.

### 13.3 Aturan data penting
- Uang disimpan sebagai **integer rupiah** (`Int`/`BigInt` di Prisma) atau `Decimal(12,2)`; di TypeScript jangan hitung uang dengan `number` desimal. **Jangan pakai float.** Tipe `decimal(12,2)` di tabel atas berarti nominal rupiah.
- Di `schema.prisma`, nama field memakai camelCase (`laundryId`) yang dipetakan ke kolom snake_case (`@map("laundry_id")`).
- Nomor HP dinormalisasi (`08xx` → `628xx`) sebelum disimpan.
- `code` nota dibuat di dalam transaksi DB dengan lock agar tidak dobel.
- Harga dan nama layanan disalin ke `order_items` (snapshot).

---

## 14. Daftar Halaman & Routing

### 14.1 Publik
| URL | Halaman |
|---|---|
| `/` | Landing page cinematic |
| `/harga` | Paket & harga (bisa section di landing) |
| `/daftar` | Registrasi laundry |
| `/masuk` | Login |
| `/kode-masuk` | Kode verifikasi dua langkah |
| `/lupa-password` | Reset password |
| `/s/{token}` | Cek status cucian pelanggan |
| `/syarat-ketentuan`, `/kebijakan-privasi` | Legal |

### 14.2 Aplikasi (owner/kasir) — prefix `/app`
| URL | Halaman | Peran |
|---|---|---|
| `/app` | Dasbor | owner, kasir (versi ringkas) |
| `/app/orders` | Daftar order + filter | owner, kasir |
| `/app/orders/create` | Order baru | owner, kasir |
| `/app/orders/{id}` | Detail order, ubah status, bayar, nota | owner, kasir |
| `/app/orders/{id}/receipt` | Nota (print/PDF) | owner, kasir |
| `/app/board` | Kanban status (P1) | owner, kasir |
| `/app/customers` | Pelanggan | owner, kasir |
| `/app/services` | Layanan & harga | owner |
| `/app/payments/receivables` | Piutang | owner, kasir |
| `/app/reports` | Laporan & ekspor | owner |
| `/app/staff` | Karyawan | owner |
| `/app/settings` | Daftar pengaturan (HP), langsung ke Profil di laptop | owner |
| `/app/settings/profile` | Profil usaha | owner |
| `/app/settings/payment` | QRIS & rekening | owner |
| `/app/settings/receipt` | Nota | owner |
| `/app/settings/whatsapp` | Hubungkan WA & template pesan | owner |
| `/app/subscription` | Status & perpanjang langganan | owner |
| `/app/onboarding` | Wizard setup awal | owner |

### 14.3 Admin LaundryKu — prefix `/admin`
| URL | Halaman |
|---|---|
| `/admin` | Ringkasan dan yang perlu ditangani |
| `/admin/laundries` | Daftar laundry & detail |
| `/admin/subscription-payments` | Verifikasi bukti bayar |
| `/admin/plans` | Kelola paket dan riwayatnya |
| `/admin/security` | Verifikasi dua langkah |

---

## 15. Notifikasi WhatsApp

### 15.1 Event & template default

| Event | Pemicu | Template default |
|---|---|---|
| `order_received` | Order disimpan | Halo {nama}, cucian Anda sudah kami terima di {laundry}. Nota {kode}, {ringkasan_item}, total {total}. Estimasi selesai {estimasi}. Cek status: {link} |
| `order_done` | Status → Selesai | Halo {nama}, cucian Anda ({kode}) sudah selesai dan siap diambil. Tagihan: {sisa_tagihan}. Bayar via QRIS/transfer: {link} |
| `pickup_reminder` | Selesai > 3 hari, belum diambil | Pengingat: cucian Anda ({kode}) masih menunggu diambil di {laundry}. {alamat} |
| `payment_received` | Status bayar → Lunas | Terima kasih {nama}, pembayaran {total} untuk nota {kode} sudah kami terima. |
| `subscription_reminder` | H-7/H-3/H-0 (ke owner) | Langganan LaundryKu Anda berakhir {tanggal}. Perpanjang: {link} |

Variabel: `{nama} {laundry} {kode} {total} {sisa_tagihan} {estimasi} {link} {alamat} {ringkasan_item} {tanggal}`.

### 15.2 Aturan teknis
- Pengiriman via **job BullMQ** (`send-whatsapp`) yang diproses worker terpisah, bukan di request, agar aplikasi tetap cepat. Server action hanya memanggil `queue.add()`.
- Retry 3 kali dengan backoff (1, 5, 15 menit); status dicatat di tabel `notifications`.
- Abstraksi `WhatsAppGateway` (interface) supaya provider bisa diganti tanpa mengubah logika bisnis.
- Jeda acak 2–5 detik antar-pesan per perangkat; batas wajar per jam (mis. 200 pesan/jam) untuk mengurangi risiko blokir.
- Tidak mengirim ke pelanggan yang `wa_opt_out = true`.
- Jika WA laundry terputus → banner peringatan di dasbor + email ke owner; link status tetap berfungsi.
- Owner bisa menonaktifkan event tertentu.
- Tanpa gateway, pesan dikirim sendiri: server menyiapkan teks dari template yang sama, tombol membuka `wa.me`, dan pengguna menekan kirim. Gambar tidak bisa dilampirkan lewat cara ini, jadi pesannya memuat tautan status. Pengiriman ini tidak tercatat di `notifications`.

---

## 16. Landing Page (Cinematic)

**Tujuan:** meyakinkan pemilik laundry untuk mencoba gratis dan memberi kesan profesional saat presentasi.

### 16.1 Struktur section
1. **Hero:** judul besar masuk bertahap ("Laundry rapi, uang tidak bocor."), mockup HP menampilkan notifikasi WA "Cucian Anda sudah selesai" yang muncul beranimasi. CTA: *Coba Gratis 30 Hari* + *Lihat Demo*.
2. **Masalah:** tumpukan nota kertas berantakan yang saat di-scroll berubah menjadi dasbor digital (scroll-scrubbed animation).
3. **Cara kerja:** 4 langkah (Order → Proses → Notifikasi → Lunas), di-pin saat scroll dengan progres garis.
4. **Fitur:** kartu fitur dengan hover/tilt halus, ikon animasi.
5. **Perbandingan:** "Cara manual vs LaundryKu" (tabel/toggle).
6. **Hitung kebocoran:** kalkulator interaktif "Selisih Rp20.000/hari = Rp600.000/bulan" vs biaya Rp50.000.
7. **Harga:** paket Basic/Pro dengan highlight.
8. **Testimoni:** diisi setelah ada laundry percontohan (gunakan testimoni asli saja).
9. **FAQ.**
10. **CTA akhir + footer:** tombol WA, kontak, legal.

### 16.2 Teknologi & aturan
- GSAP + ScrollTrigger + SplitText, smooth scroll **Lenis**.
- Referensi gaya dari galeri desain (mis. GetLayers) sebagai **inspirasi saja**, tidak menyalin layout/aset berlisensi.
- **Wajib** menghormati `prefers-reduced-motion` (animasi dimatikan/diperhalus).
- Target Lighthouse mobile: Performance ≥ 85, Accessibility ≥ 90.
- Gambar WebP/AVIF, video hero ≤ 2 MB atau diganti animasi CSS/SVG/Lottie.
- Aplikasi kasir/dasbor **tidak** memakai animasi berat; hanya micro-interaction (transisi, ceklis tersimpan, angka naik).

---

## 17. Desain UI/UX

Bagian ini diperbarui di versi 1.3 setelah redesign aplikasi pemilik dan kasir selesai. Rincian ukuran, komponen, dan perilakunya ada di [redesign/DESIGN_SYSTEM.md](redesign/DESIGN_SYSTEM.md); contoh hidupnya di `/style-guide`. Jika berbeda, dokumen itu yang berlaku.

### 17.0 Arah Desain: Tenang, Cepat, Jelas

| Kata kunci | Artinya di LaundryKu | Cara menerapkan |
|---|---|---|
| **Tenang** | Enak dilihat lama oleh kasir seharian | Latar abu kebiruan muda, kartu putih bergaris tepi tipis tanpa bayangan, menu samping biru tua, satu warna utama. Warna lain hanya untuk status |
| **Menuntun** | Layar menunjukkan pekerjaan berikutnya | "Perlu ditangani" di Beranda, daftar order dibuka di pekerjaan yang masih berjalan, satu tombol utama per layar |
| **Cepat** | Selesai dengan sedikit langkah | Order baru dalam satu layar, detail order di panel samping (laptop) atau satu halaman (HP), transisi paling lama 250 ms |
| **User-friendly** | Bisa dipakai tanpa pelatihan panjang | Tombol minimal 44 px; label bahasa sehari-hari; konfirmasi sebelum aksi berisiko; keadaan kosong yang memberi arahan ("Belum ada order hari ini, buat order pertama") |

**Aturan animasi:**
- Aplikasi: hanya *micro-interaction* (≤ 250 ms, `transform` dan `opacity`) yang memberi umpan balik, tidak pernah menghalangi input.
- Landing page: boleh cinematic, tetap ≤ 1 detik per animasi masuk dan tidak memblokir scroll.
- Hormati `prefers-reduced-motion`.

**Palet:**

| Peran | Hex di aplikasi |
|---|---|
| Utama / utama tua | `#2563EB` / `#1D4ED8` |
| Pilihan aktif | `#EAF1FF` |
| Menu samping | `#14264F` |
| Teks / teks pendukung | `#0F172A` / `#526077` |
| Latar / kartu | `#F4F7FB` / `#FFFFFF` |
| Garis / tepi isian | `#DCE4EF` / `#7F8EA3` |
| Peringatan / bahaya | `#92400E` / `#B91C1C` |

Panel admin dan halaman cek status memakai palet yang sama. Landing page dan halaman masuk memakai biru yang sama dengan latar dan sudutnya sendiri.

**Tipografi:** *Plus Jakarta Sans* (judul & UI) dengan angka tabular untuk nominal Rupiah agar rata saat dibandingkan.

### 17.0.1 Referensi Desain
- **Aplikasi (dasbor & kasir):** Mobbin, Dribbble/Behance (kata kunci: *POS dashboard*, *laundry app*, *admin dashboard mobile*). Pelajari pola alur, bukan menyalin tampilan.
- **Landing page:** GetLayers, Godly, Awwwards, Land-book, Framer Gallery. Ambil gaya (ritme animasi, tipografi besar, transisi scroll), bukan layout atau aset berlisensi.
- Kumpulkan 10–15 referensi dalam satu moodboard Figma sebelum mockup.

### 17.0.2 Aset Visual Landing Page

| Section | Visual | Sumber |
|---|---|---|
| Hero | Mockup HP + laptop berisi dasbor LaundryKu, notifikasi WA "Cucian Anda sudah selesai" muncul beranimasi | Mockup Figma dulu, diganti screenshot aplikasi asli setelah sprint 3–5 |
| Masalah | Tumpukan nota kertas yang berubah menjadi dasbor rapi | Ilustrasi SVG buatan sendiri / foto stok |
| Cara kerja | 4 ilustrasi: timbang → proses → notifikasi → lunas | Ikon/ilustrasi berlisensi komersial atau buatan sendiri |
| Fitur | Potongan layar nota, status, laporan | Screenshot aplikasi asli |
| Suasana | Foto laundry kiloan, baju terlipat | Foto sendiri di laundry percontohan, atau Unsplash/Pexels |
| Testimoni | Foto & nama pemilik laundry percontohan | Foto asli dengan izin; tidak ada testimoni karangan |
| Identitas | Logo, favicon, ikon PWA | Dibuat di Figma |

Format: WebP/AVIF untuk foto, SVG/Lottie untuk ilustrasi animasi; hindari video hero berat.

### 17.1 Prinsip
- **Mobile-first, satu tangan:** menu bawah di HP dengan tombol "Baru" di tengah, menu samping mulai 768 px, minimal 44 px.
- **Cepat:** order baru dalam satu layar; autocomplete pelanggan; keypad angka untuk berat.
- **Jelas:** warna status konsisten. Daftar tampil sebagai tabel di laptop dan kartu di HP.
- **Bahasa sederhana:** "Tandai Selesai", bukan "Update Status".

### 17.2 Warna status
Status cucian selalu berupa badge dengan ikon dan teks.

| Status | Warna |
|---|---|
| Diterima | Abu-abu |
| Dicuci | Biru |
| Disetrika | Ungu |
| Selesai | Hijau |
| Diambil | Putih bergaris tepi |
| Dibatalkan | Merah |

Status bayar berupa teks, bukan badge, supaya tidak tertukar dengan status cucian: "Belum bayar" dan "DP, sisa Rp…" amber tebal, "Lunas" abu-abu. Order yang lewat estimasi ditandai teks merah, bukan status baru.

### 17.3 Identitas
- Warna utama: biru segar (bersih, kepercayaan) dengan biru tua sebagai pendamping.
- Font: Plus Jakarta Sans.
- Logo: wordmark "LaundryKu" + ikon gantungan baju.

### 17.4 Layar yang perlu dimockup (Figma)
1. Login & daftar
2. Wizard onboarding
3. Dasbor owner (HP & desktop)
4. Daftar order
5. Order baru
6. Detail order (status, bayar, nota)
7. Nota thermal 58 mm
8. Halaman cek status pelanggan
9. Layanan & harga
10. Laporan
11. Pengaturan WA & template
12. Langganan & perpanjangan
13. Panel admin
14. Landing page

---

## 18. Keamanan & Privasi Data

| Aspek | Penerapan |
|---|---|
| Isolasi tenant | `tenantDb()` terpusat + `laundryId` dari sesi + (P1) Postgres RLS + test otomatis |
| Autentikasi | Hash password (bcrypt/argon2), rate limit login, session aman (HttpOnly, Secure, SameSite), verifikasi dua langkah untuk admin |
| Otorisasi | `requireRole()` di setiap server action/route + middleware Next.js untuk rute `/app` & `/admin` |
| Input | Validasi Zod di setiap server action; React escaping (anti-XSS, hindari `dangerouslySetInnerHTML`); Prisma parameterized query (anti-SQL injection); Server Actions dengan cek origin bawaan Next.js |
| Link status | Token acak 12 karakter; data pelanggan disamarkan sebagian; rate limit akses |
| Rahasia | Token WA gateway dienkripsi (AES-256-GCM, kunci di env); `.env` tidak masuk repo; variabel rahasia tidak diberi prefix `NEXT_PUBLIC_` |
| File upload | Validasi tipe & ukuran (≤ 2 MB), disimpan di luar `public` atau dengan nama acak |
| Transport | HTTPS wajib (HSTS) |
| Backup | Harian, simpan 14 hari, disimpan di lokasi terpisah dari server |
| Audit | Activity log untuk aksi penting (batal order, ubah harga, impersonate) |
| Privasi (UU PDP No. 27/2022) | Data pelanggan hanya untuk layanan; kebijakan privasi; opt-out WA; hapus data saat laundry berhenti berlangganan (setelah masa retensi, mis. 90 hari) |
| Legal | Syarat & ketentuan langganan; pendaftaran PSE Lingkup Privat; NIB via OSS |

---

## 19. Pengujian

### 19.1 Otomatis (Vitest + Playwright)
| Area | Contoh test |
|---|---|
| Tenant isolation | User laundry A mengakses order laundry B → 404/403 |
| Hitung order | 3,5 kg × 7.000 = 24.500; diskon; multi-item |
| Status | Transisi valid/invalid; log tercatat |
| Pembayaran | DP + pelunasan → status `paid`; kembalian tunai benar |
| Langganan | Langganan habis → POST order ditolak, GET laporan boleh |
| Notifikasi | Status Selesai → job `send-whatsapp` masuk antrean (pakai FakeGateway & queue mock) |
| Kode nota | 100 order paralel → tidak ada kode dobel |
| Role | Kasir tidak bisa membuka `/app/reports` dan `/app/settings` |

Target: alur inti (order, pembayaran, tenant, langganan) **tercakup test**; jalankan di GitHub Actions setiap push.

### 19.2 Manual / Black-box
Tabel skenario: *ID – Skenario – Langkah – Hasil yang diharapkan – Hasil – Status*. Tabel ini juga bisa dipakai untuk laporan akhir mata kuliah.

### 19.3 UAT (uji coba lapangan)
- 1–3 laundry percontohan selama 2 minggu.
- Ukur: waktu input order, kendala, kepuasan (kuesioner 1–5), bug.

---

## 20. Deployment & DevOps

### 20.1 Lingkungan
| Env | Tujuan | Catatan |
|---|---|---|
| local | Pengembangan | `pnpm dev` + Docker Compose untuk Postgres & Redis |
| staging | Uji sebelum rilis | subdomain `staging.laundryku.id` |
| production | Pengguna nyata | `laundryku.id` |

### 20.2 Server produksi (awal)
- VPS 2 vCPU, 2–4 GB RAM, 40 GB SSD (lokasi Indonesia/Singapura)
- Ubuntu 24.04 + Docker; **Coolify** (opsional) untuk deploy, SSL, dan log
- Container: `web` (Next.js standalone), `worker` (BullMQ), `postgres:16`, `redis:7`
- Job terjadwal berjalan di container `worker` (BullMQ repeatable jobs), restart otomatis (`restart: unless-stopped`)
- Backup: `pg_dump` terjadwal ke storage terpisah (R2/S3)
- Certbot SSL, firewall UFW (22, 80, 443), fail2ban
- (Opsional) WAHA di Docker pada server yang sama/terpisah

### 20.3 CI/CD (GitHub Actions)
1. Push/PR → `pnpm lint`, `tsc --noEmit`, Vitest, Playwright (smoke)
2. Merge ke `main` → deploy ke staging otomatis
3. Tag rilis `v*` → build Docker image → deploy ke production (Coolify webhook / SSH `docker compose pull && up -d`), jalankan `prisma migrate deploy`

### 20.4 Jadwal scheduler
| Tugas | Jadwal |
|---|---|
| Kirim pengingat ambil cucian | Setiap hari 09:00 WIB |
| Cek & ubah status langganan | Setiap jam |
| Pengingat langganan ke owner | Setiap hari 08:00 WIB |
| Cek koneksi WA device | Setiap 15 menit |
| Backup database | Setiap hari 02:00 WIB |
| Bersihkan log notifikasi > 180 hari | Mingguan |

---

## 21. Roadmap & Sprint

Asumsi: 2 orang, mulai Januari 2027. Pendekatan: **frontend dulu dengan data mock, lalu fitur disambungkan ke backend satu per satu.**

### 21.1 Prinsip pendekatan frontend-first
- Tampilan dibuat dan direvisi lebih dulu dengan **data mock**, tanpa database, auth sungguhan, atau WA.
- **Types TypeScript** dibuat dari skema §13 sejak awal; data mock wajib mengikuti bentuk yang sama.
- Semua halaman mengambil dan mengubah data **hanya lewat lapisan data** di `src/data/` (mis. `getOrders()`, `createOrder()`, `changeOrderStatus()`). Di fase 1 fungsi ini memakai mock; di fase 2 isinya diganti ke server actions + Prisma **tanpa mengubah komponen tampilan**.
- Aksi di fase 1 (simpan, ubah status, bayar) cukup mengubah state lokal/mock agar alur bisa diklik dan dirasakan.
- Mockup desain (Figma atau mockup Claude) menjadi acuan wajib sebelum layar dibuat.

### 21.2 Fase 1: Desain & Frontend (data mock)

| Tahap | Fokus | Isi | Hasil |
|---|---|---|---|
| 1A (1 minggu) | Mockup & persiapan | Survei laundry, moodboard, mockup 4 layar inti (dasbor, order baru, daftar order, cek status) | Arah desain disetujui |
| 1B (1 minggu) | Design system | Setup Next.js + Tailwind + shadcn/ui + Motion; token §17; halaman `/style-guide`; types §13; data mock (5 layanan, 20 pelanggan, 60 order 30 hari) | Komponen siap pakai, tidak putih polos |
| 1C (2 minggu) | Layar aplikasi | Login, onboarding, dasbor, daftar & detail order, order baru, nota, pelanggan, layanan, laporan, karyawan, pengaturan, langganan | Seluruh alur owner/kasir bisa diklik |
| 1D (1 minggu) | Layar publik & admin | Halaman cek status `/s/[token]`, panel admin, empty state & skeleton | Semua layar lengkap |
| 1E (1 minggu) | Landing page | Landing cinematic §16 (GSAP + Lenis), legal | Siap untuk presentasi visual |

**Gerbang fase 1:** semua layar di §14 ada, responsif 360 px, alur order → status → bayar → laporan bisa diklik dengan data mock, dan tim menyetujui tampilannya.

### 21.3 Fase 2: Sambungkan Fitur ke Backend

| Sprint | Fokus | Yang diganti dari mock ke sungguhan | Hasil demo |
|---|---|---|---|
| 2.1 | Fondasi backend | PostgreSQL + Prisma (§13), Docker Compose, Better Auth, role, `tenantDb()` §12.1, tes isolasi tenant | Login & data tersimpan |
| 2.2 | Data master | Profil laundry, layanan & harga, pelanggan, karyawan, onboarding | Owner atur laundry sungguhan |
| 2.3 | Order & pembayaran | Order, kode nota, status + log, pembayaran/DP/piutang, nota PDF, halaman cek status | Alur inti berjalan nyata |
| 2.4 | WhatsApp | BullMQ + Redis, worker, gateway (Fonnte), template, pengingat | Pelanggan menerima WA |
| 2.5 | Laporan | Dasbor & laporan dari data nyata, ekspor PDF/Excel | Pemilik memantau usaha |
| 2.6 | Langganan & admin | Plans, subscription, middleware, perpanjangan, panel admin | Siap dipakai berbayar |
| 2.7 | Rilis | PWA, header keamanan, backup, deploy VPS, UAT laundry percontohan | Go-live |

Setiap sprint fase 2: hapus mock untuk bagian itu, tulis test, pastikan tampilan tidak berubah.

### Pembagian tugas
| Fahren (Dev Lead) | Zaky (Produk, UI & Bisnis) |
|---|---|
| Arsitektur, database, backend, multi-tenant | Survei & validasi kebutuhan |
| Integrasi WA, queue, scheduler | Mockup Figma, desain UI |
| Deploy, server, CI/CD | Konten & animasi landing page (bersama Fahren) |
| Automated test | Black-box test, UAT, pelatihan klien |
| Panel admin | Dokumentasi, panduan pengguna, promosi |

### Definition of Done (per fitur)
- Sesuai kriteria penerimaan
- Ada test untuk logika inti
- Lolos ESLint, Prettier & `tsc --noEmit`
- Responsif di HP 360 px
- Sudah dicoba di staging (fase 2)
- Di fase 1: sesuai mockup yang disetujui dan data lewat `src/data/`
- Di-commit ke Git

---

## 22. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Nomor WA laundry diblokir (gateway tidak resmi) | Notifikasi gagal | Pesan transaksional saja, jeda & batas kirim, opt-out, link status sebagai cadangan, rencana migrasi ke WA Business API resmi |
| Pemilik laundry enggan beralih dari cara manual | Penjualan lambat | Trial gratis, setup & pelatihan langsung, fokus pada kontrol uang, testimoni percontohan |
| Kebocoran data antar-laundry | Fatal (kepercayaan & hukum) | `tenantDb()` terpusat, larangan import prisma mentah, RLS (P1), test otomatis wajib, code review |
| Server mati | Laundry tidak bisa input | Monitoring uptime (UptimeRobot), backup harian, prosedur restore teruji, mode darurat cetak nota manual |
| Internet laundry tidak stabil | Input terhambat | PWA ringan, halaman kecil; P2: antrean offline |
| Ruang lingkup membengkak | Tidak selesai tepat waktu | Pegang daftar MVP di §5.1; fitur baru masuk backlog |
| Waktu tim terbatas (kuliah) | Jadwal mundur | Sprint kecil, prioritas P0, demo tiap sprint |

---

## 23. Pertanyaan Terbuka

1. Provider WA mana yang dipakai di MVP: **Fonnte** (berbayar, mudah) atau **WAHA** (self-hosted, gratis)? Perlu cek harga & ketentuan terbaru.
2. Apakah kasir boleh melihat omzet hari ini?
3. Pembulatan berat: per 0,1 kg, per 0,5 kg, atau minimal 1 kg? (tanyakan saat survei)
4. Apakah perlu layanan "satuan" (jas, bed cover, sepatu) sejak MVP? (asumsi: ya)
5. Retensi data setelah laundry berhenti berlangganan: 90 hari cukup?
6. Pembayaran langganan di MVP manual (transfer + konfirmasi admin). Kapan beralih ke payment gateway?
7. Nama domain final: laundryku.id tersedia? Alternatif: laundryku.my.id / getlaundryku.id.

---

## 24. Lampiran: Glosarium

| Istilah | Arti |
|---|---|
| SaaS | Software as a Service, perangkat lunak yang disewakan berlangganan |
| B2B | Business to Business, menjual ke pelaku usaha |
| Multi-tenant | Satu aplikasi dipakai banyak usaha dengan data terpisah |
| PWA | Progressive Web App, web yang bisa dipasang seperti aplikasi |
| MVP | Minimum Viable Product, versi pertama dengan fitur inti |
| MRR | Monthly Recurring Revenue, pendapatan langganan per bulan |
| Churn | Persentase pelanggan yang berhenti berlangganan |
| Queue | Antrean pekerjaan latar belakang (mis. kirim WA) |
| WA Gateway | Layanan penghubung aplikasi dengan WhatsApp |
| UAT | User Acceptance Testing, uji coba oleh pengguna nyata |
| Snapshot harga | Harga disalin ke order agar tidak berubah saat harga layanan diubah |
