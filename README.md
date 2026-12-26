# LaundryKu

Aplikasi web untuk mengelola usaha laundry kiloan: catat order, kirim nota lewat WhatsApp, pantau status cucian, dan lihat laporan uang masuk dari HP maupun laptop.

## Tampilan

**Landing page**

![Bagian hero landing page LaundryKu](docs/images/landing-hero.webp)

**Halaman masuk**

![Halaman masuk LaundryKu dengan foto ruang laundry dan form login](docs/images/halaman-masuk.webp)

## Fitur

- **Kasir dan nota:** total dihitung otomatis dari daftar harga, nota bisa dicetak di kertas 58 mm atau dikirim lewat WhatsApp.
- **Status cucian:** dari diterima sampai diambil, dan pelanggan bisa mengeceknya sendiri lewat tautan.
- **Pembayaran dan piutang:** tunai, QRIS, dan transfer.
- **Laporan:** harian sampai bulanan, dengan ekspor PDF dan Excel di paket Pro.
- **Akun kasir** dengan hak akses terpisah dari pemilik.
- **Banyak laundry dalam satu sistem**, dengan data yang terpisah satu sama lain.

## Teknologi

Next.js 16, React 19, TypeScript, Tailwind CSS 4, PostgreSQL 16 dengan Prisma 7, Better Auth, BullMQ dengan Redis, GSAP, dan Motion.

## Menjalankan di komputer sendiri

Butuh Node.js, pnpm, dan Docker.

```bash
corepack enable pnpm
cp .env.example .env     # isi BETTER_AUTH_SECRET dan ENCRYPTION_KEY
pnpm install
pnpm services:up         # PostgreSQL dan Redis
pnpm db:deploy
pnpm db:seed
pnpm dev                 # http://localhost:3000
pnpm worker:dev          # di terminal kedua
```

Di Windows tanpa Docker, jika PostgreSQL dan Redis sudah terpasang, cukup klik dua kali `mulai.cmd`.

## Pemeriksaan

```bash
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:integration    # memakai database uji yang isinya dihapus
```

## Status

Masih dalam pengembangan dan belum dibuka untuk umum. Kebutuhan lengkapnya ada di [docs/PRD.md](docs/PRD.md).
