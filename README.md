# LaundryKu

LaundryKu adalah aplikasi web untuk mengelola usaha laundry kiloan. Pemilik dan kasir mencatat order, menerima pembayaran, memantau status cucian, dan melihat uang masuk dari HP maupun laptop. Pelanggan bisa mengecek cuciannya sendiri lewat tautan, tanpa memasang aplikasi.

Satu sistem dipakai banyak laundry dengan cara berlangganan (SaaS multi-tenant), dan data setiap laundry terpisah satu sama lain.

> Masih dalam pengembangan dan belum dibuka untuk umum.

## Tampilan

**Halaman depan**

![Bagian hero landing page LaundryKu](docs/images/landing-hero.webp)

**Halaman masuk**

![Halaman masuk LaundryKu dengan foto ruang laundry dan form login](docs/images/halaman-masuk.webp)

**Beranda pemilik laundry**

![Beranda pemilik laundry dengan uang masuk, jumlah order per status, dan daftar yang perlu ditangani](docs/images/beranda-pemilik.webp)

## Siapa yang memakai

| Peran               | Yang bisa dilakukan                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------- |
| **Pemilik**         | Semua urusan laundry: order, pelanggan, harga layanan, laporan, akun kasir, dan langganan   |
| **Kasir**           | Mencatat order, mengubah status cucian, menerima pembayaran, dan melihat piutang            |
| **Admin LaundryKu** | Mengelola laundry yang terdaftar, memeriksa bukti bayar langganan, dan mengatur harga paket |
| **Pelanggan**       | Melihat status cucian dan tagihan lewat tautan, tanpa akun                                  |

## Fitur

- **Order dan nota:** total dihitung otomatis dari daftar harga. Nota bisa dicetak di kertas 58 mm, diunduh sebagai PDF, atau dikirim lewat WhatsApp.
- **Status cucian:** diterima, dicuci, disetrika, selesai, sampai diambil.
- **Pembayaran:** tunai, QRIS, dan transfer, termasuk uang muka dan daftar piutang.
- **WhatsApp:** tombol "Kabari pelanggan" membuka WhatsApp dengan pesan yang sudah terisi. Pengiriman otomatis tersedia jika laundry memasang akun [Fonnte](https://fonnte.com) sendiri.
- **Laporan:** uang masuk harian sampai bulanan. Rincian per kasir serta ekspor PDF dan Excel ada di paket Pro.
- **Langganan:** masa coba 30 hari, lalu paket Basic atau Pro. Setelah habis dan lewat masa tenggang, data tetap bisa dilihat tetapi tidak bisa diubah.
- **Panel admin:** ringkasan yang perlu ditangani, riwayat perubahan, dan verifikasi dua langkah.

## Tech stack

| Bagian             | Teknologi                                                  |
| ------------------ | ---------------------------------------------------------- |
| Framework          | Next.js 16 (App Router), React 19, TypeScript              |
| Tampilan           | Tailwind CSS 4, shadcn/ui (Radix UI), Lucide, GSAP, Motion |
| Form dan validasi  | React Hook Form, Zod                                       |
| Database           | PostgreSQL 16 dengan Prisma 7                              |
| Login              | Better Auth (email dan password, verifikasi dua langkah)   |
| Antrean dan jadwal | BullMQ dengan Redis, dijalankan proses worker terpisah     |
| Dokumen            | React PDF, ExcelJS, QRCode                                 |
| Pesan              | Fonnte (WhatsApp), Nodemailer (email)                      |
| Pengujian          | Vitest, ESLint, Prettier, GitHub Actions                   |

## Menjalankan di komputer sendiri

### 1. Siapkan programnya

- [Git](https://git-scm.com)
- [Node.js](https://nodejs.org) versi 22 atau 24
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), untuk PostgreSQL dan Redis

### 2. Clone repo

```bash
git clone https://github.com/Renkaslana/LaundryKu.git
cd LaundryKu
```

### 3. Pasang dependensi

```bash
corepack enable pnpm
pnpm install
```

Jika `corepack enable` ditolak di Windows, jalankan terminal sebagai Administrator.

### 4. Buat file `.env`

```bash
cp .env.example .env
```

Buat dua kunci acak dengan menjalankan perintah ini dua kali:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Lalu isi di `.env`:

| Nama                 | Isi                                                          |
| -------------------- | ------------------------------------------------------------ |
| `BETTER_AUTH_SECRET` | Kunci acak pertama                                           |
| `ENCRYPTION_KEY`     | Kunci acak kedua                                             |
| `DEMO_LOGIN`         | `1`, supaya halaman masuk menampilkan akun demo untuk diklik |

Isian lain boleh dibiarkan. Bawaannya, pesan WhatsApp hanya dicetak di terminal worker dan email dicetak di terminal web, jadi tidak ada yang terkirim sungguhan. Jangan pernah mengunggah `.env`.

### 5. Siapkan database

```bash
pnpm services:up
pnpm db:deploy
pnpm db:seed
pnpm db:demo
```

Urutannya: menyalakan PostgreSQL dan Redis, membuat tabel, mengisi paket Basic dan Pro, lalu mengisi laundry contoh beserta akun demonya.

### 6. Jalankan

Buka dua terminal di folder proyek.

```bash
pnpm dev
```

```bash
pnpm worker:dev
```

Buka <http://localhost:3000/masuk> dan pilih akun demo Pemilik, Kasir, atau Admin. Untuk mematikan database, jalankan `pnpm services:down`.

### Windows tanpa Docker

Bisa dipakai jika PostgreSQL terpasang di `C:\Program Files\PostgreSQL` dan Redis dari Laragon ada di `C:\laragon\bin\redis`. Kerjakan langkah 2 sampai 4, lalu klik dua kali `mulai.cmd`. Skrip itu mengerjakan langkah 5 dan 6 sekaligus, dengan data terpisah di folder `.local/`.

## Perintah lain

| Perintah                             | Gunanya                                                                |
| ------------------------------------ | ---------------------------------------------------------------------- |
| `pnpm build` dan `pnpm start`        | Membuat dan menjalankan versi produksi                                 |
| `pnpm lint`, `pnpm format:check`     | Memeriksa gaya kode                                                    |
| `pnpm typecheck`                     | Memeriksa tipe TypeScript                                              |
| `pnpm test:unit`                     | Tes tanpa database                                                     |
| `pnpm test:integration`              | Tes dengan database uji (`TEST_DATABASE_URL`), yang **isinya dihapus** |
| `pnpm db:migrate --name <nama>`      | Membuat migrasi setelah mengubah `prisma/schema.prisma`                |
| `pnpm admin:create <email> "<nama>"` | Membuat akun admin; password dibuat lewat "Lupa password?"             |
| `pnpm admin:reset-2fa <email>`       | Mematikan verifikasi dua langkah jika HP admin hilang                  |

## Struktur folder

```text
prisma/            Skema database, migrasi, dan data contoh
scripts/           Skrip menjalankan aplikasi di Windows tanpa Docker
src/app/           Halaman: depan, masuk, aplikasi laundry, dan panel admin
src/components/    Komponen tampilan
src/lib/           Aturan bisnis yang tidak bergantung pada server
src/server/        Akses database, server action, dan layanan WhatsApp
src/worker/        Proses pengirim pesan dan tugas terjadwal
tests/             Tes unit dan integrasi
docs/              Dokumen kebutuhan dan catatan desain
```

## Dokumentasi

- [PRD](docs/PRD.md): kebutuhan lengkap, alur, dan desain database
- [Design system](docs/redesign/DESIGN_SYSTEM.md): warna, komponen, dan aturan tampilan
- [CLAUDE.md](CLAUDE.md): arsitektur dan aturan kode, termasuk pemisahan data antar-laundry
