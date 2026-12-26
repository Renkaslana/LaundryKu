# LaundryKu

SaaS manajemen laundry kiloan (multi-tenant, PWA, Bahasa Indonesia). Sumber kebutuhan: [docs/PRD.md](docs/PRD.md); nomor § di bawah merujuk ke sana.

**Status:** Sprint 0 sampai 6 selesai (fondasi, auth, data master, onboarding, order, pembayaran, nota, halaman status publik, WhatsApp lewat Fonnte, dasbor, laporan dan ekspor, akun kasir, langganan, panel admin), kecuali PWA dari Sprint 6. Halaman depan (§16, bagian dari Sprint 7) juga selesai. Fitur di §5.2 di luar MVP.

**Sejak PRD 1.2 urutannya frontend-first (§21.1).** Backend yang sudah jadi dipertahankan (keputusan pemilik), tampilannya diganti. Tahap 1B selesai: design system, `/style-guide`, `src/types`, dan `src/data`. Kerjakan satu tahap §21.2 per permintaan, jangan mendahului.

## Perintah

Laptop pemilik proyek (Windows, tanpa Docker dan pnpm): klik dua kali `mulai.cmd`, atau `node scripts/local.mjs`. Skrip ini menyalakan PostgreSQL dan Redis dari program yang sudah terpasang dengan data sendiri di `.local/`, lalu migrasi, seed, data contoh, web, dan worker. Halaman masuk menampilkan tiga akun uji (pemilik, kasir, admin); akun untuk keadaan lain ditulis di `src/server/demo-accounts.ts` dan diketik sendiri. Pilihannya tampil jika `DEMO_LOGIN=1` (tidak pernah tampil di produksi). Mulai dari nol: matikan, lalu hapus `.local/` dan `storage/`. PostgreSQL di port 5432 bukan milik proyek ini, jangan disentuh.

```bash
corepack enable pnpm                # sekali saja; versi pnpm dikunci di package.json
cp .env.example .env                # lalu isi BETTER_AUTH_SECRET dan ENCRYPTION_KEY
pnpm install                        # sekaligus prisma generate
pnpm services:up                    # Postgres :5433 dan Redis :6380
pnpm db:deploy && pnpm db:seed      # migrasi + paket Basic/Pro
pnpm dev                            # web
pnpm worker:dev                     # terminal kedua: kirim WhatsApp dan tugas terjadwal

pnpm lint && pnpm format:check && pnpm typecheck && pnpm test   # wajib lolos sebelum selesai
pnpm test:unit                      # tanpa database
pnpm test:integration               # butuh TEST_DATABASE_URL dan TEST_REDIS_URL; semua isinya dihapus
pnpm admin:create <email> "<nama>"  # akun admin LaundryKu; password lewat "Lupa password?"
pnpm db:migrate --name <nama>       # setelah mengubah schema.prisma
```

## Arsitektur

- Next.js 16 App Router (Turbopack) + React 19, TypeScript strict, Tailwind 4, shadcn/ui.
- PostgreSQL 16 lewat Prisma 7 (driver adapter `pg`). Client digenerate ke `src/generated/prisma`, tidak di-commit.
- Better Auth: email + password, sesi di database.
- BullMQ 6 + Redis. Worker adalah proses terpisah (`src/worker/index.ts`) dan harus selalu hidup.

| Lokasi                                          | Isi                                                                                                                                                             |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                                      | Route: `(marketing)`, `(auth)`, `app/`, `admin/`, `s/[token]`, `api/`                                                                                           |
| `src/components/ui/`                            | Komponen shadcn/ui                                                                                                                                              |
| `src/server/prisma.ts`                          | Client mentah, internal `src/server` saja                                                                                                                       |
| `src/server/db.ts`                              | `tenantDb()` dan `adminDb()`                                                                                                                                    |
| `src/server/tenant-scope.ts`                    | Aturan isolasi yang dipakai `tenantDb()`                                                                                                                        |
| `src/server/auth.ts`                            | Better Auth, `getSession()`, `requireRole()`                                                                                                                    |
| `src/server/tenant.ts`                          | `requireTenant()` untuk action yang mengubah data, `requireTenantRead()` untuk membaca, `requireTenantPage()` untuk halaman, `runAction()`                      |
| `src/server/actions/`                           | Server actions                                                                                                                                                  |
| `src/server/queries.ts`                         | Query baca yang hasilnya siap dikirim ke komponen client                                                                                                        |
| `src/server/storage.ts`, `email.ts`             | Gambar di disk lokal dan email SMTP                                                                                                                             |
| `src/server/orders.ts`                          | `priceOrder()` (hitung dari harga di database), `nextOrderCode()` (kode nota), `runOrderAction()`                                                               |
| `src/server/receipt.ts`, `receipt-pdf.tsx`      | Isi nota, QR, dan PDF                                                                                                                                           |
| `src/server/reports.ts`, `staff.ts`             | Angka dasbor, laporan, dan aktivitas kasir                                                                                                                      |
| `src/server/report-export.ts`, `report-pdf.tsx` | Isi laporan (sama untuk PDF dan Excel) dan pembuat filenya                                                                                                      |
| `src/server/plan.ts`                            | Hak paket: `hasFeature()`, `cashierLimit()`                                                                                                                     |
| `src/lib/subscription.ts`                       | Aturan langganan: `effectiveStatus()`, harga, `renewedEnd()`                                                                                                    |
| `src/server/admin.ts`, `billing.ts`             | `requireAdmin()`, angka panel admin; rekening LaundryKu dari env                                                                                                |
| `src/server/services/subscription.ts`           | Sinkron status dan pengingat langganan                                                                                                                          |
| `src/server/queue.ts`, `worker.ts`              | Antrean BullMQ, jadwal, dan pemroses job                                                                                                                        |
| `src/server/services/whatsapp/`                 | Gateway (Fonnte, fake), isi pesan, pengiriman, perangkat, pengingat                                                                                             |
| `src/server/crypto.ts`                          | Enkripsi token                                                                                                                                                  |
| `src/components/marketing/`                     | Halaman depan, satu file per bagian; teks di `content.ts`, gerak gulir di `motion.tsx`                                                                          |
| `src/server/public-plans.ts`                    | Paket untuk halaman depan, tanpa sesi                                                                                                                           |
| `src/components/app/form.tsx`                   | Field form dan `submitTo()`                                                                                                                                     |
| `src/lib/`                                      | Kode murni: `schemas.ts` (Zod, dipakai client dan server), `order-calc.ts`, `order-status.ts`, `payment.ts`, `period.ts` (tanggal WIB), `phone.ts`, `format.ts` |
| `tests/unit`, `tests/integration`               | Vitest; integrasi memakai Postgres sungguhan, bukan mock                                                                                                        |

## Data mock (§21.1)

- `src/types/`: bentuk semua tabel §13. Id string, uang rupiah bulat, waktu `Date`. Enum-nya harus sama dengan Prisma (dijaga `tests/unit/mock-data.test.ts`).
- `src/data/mock/`: 5 layanan, 20 pelanggan, 60 order dalam 30 hari. Acak tetapi selalu sama, tanggalnya mengikuti hari ini, dan hidup di memori (kembali semula saat dimuat ulang).
- `src/data/*.ts`: fungsi async `getOrders()`, `createOrder()`, `changeOrderStatus()`, dan lainnya. Hasil baca adalah salinan, dan aksi mengembalikan `ActionResult` yang sama dengan server action. Aturannya memakai kode `src/lib` yang sama dengan server.
- Komponen tidak boleh mengimpor `@/data/mock`, dan `src/data` tidak boleh mengimpor `@/server`, `@/generated`, atau `next` (keduanya ditolak ESLint).
- **Saat ini hanya `/style-guide` yang memakai `src/data`.** Layar `/app` dan `/admin` tetap membaca data asli lewat `src/server`; jangan dialihkan ke mock. Layar baru yang belum punya backend memakai `src/data`.

## Design system (§17)

Contoh hidup semua komponen: `/style-guide`. Tambahkan komponen baru ke sana.

- **Tidak boleh putih polos.** Menu samping dan pita judul biru, kartu statistik berikon warna dengan gradien tipis. Warna hanya dari token `globals.css`, jangan menulis hex di komponen.
- **Pita judul:** `PageHeader` menggambar pita yang turun ke belakang isi pertama, jadi isi pertama harus berlatar (kartu atau kolom isian). Induknya perlu `isolate overflow-x-clip` selebar layar. Pakai `plain` di halaman tanpa pita. Tombol di dalam `.band` otomatis dibalik warnanya.
- **Kartu:** `Card`, `StatCard` (`tone`: blue, teal, green, amber, violet, rose), atau `Section`. Warna nada selalu dari `TONES`: `soft` untuk latar, `ink` untuk teks di atasnya. Teks abu-abu di atas `soft` kurang kontras.
- **Badge:** `StatusBadge` (§17.2, berikon) dan `PaymentLabel` (tanpa ikon). Warna status tidak dipakai untuk hal lain.
- **Tombol:** satu tombol utama per layar. Teks di atas toska harus gelap (`accent`), karena putih di atas #14B8A6 kurang kontras.
- **Gerak:** pakai `m` dan `SlideUp` dari `ui/motion.tsx` di dalam `MotionProvider`, paling lama 250 ms, hanya `transform` dan `opacity`. Isi yang dirender server jangan mulai dari `opacity: 0`.

## Aturan isolasi tenant (paling penting)

Kebocoran data antar-laundry adalah risiko fatal (§22).

```ts
// Server action
return runAction(async () => {
  const { db, user } = await requireTenant("owner", "cashier"); // db sudah terkunci ke laundry sesi
  const parsed = schema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  // ...
});

// Halaman (mengalihkan, bukan melempar error)
const { db } = await requireTenantPage("owner");
```

1. Fitur owner/kasir hanya memakai `tenantDb(laundryId)`. Panel admin memakai `await adminDb()`.
2. `laundryId` selalu dari sesi server, tidak pernah dari form, URL, atau body. Satu-satunya pengecualian: `src/server/public-order.ts` membaca satu order lewat token acak untuk `/s/{token}`. Kolomnya dipilih satu per satu; jangan menambah data pribadi, catatan, atau nama kasir.
3. Jangan impor `@/server/prisma` atau `@/generated/prisma/client` di luar `src/server` (ditolak ESLint). Enum boleh dari `@/generated/prisma/enums`.
4. Di `tenantDb()`:
   - `laundryId` terisi otomatis, tidak perlu ditulis saat `create`.
   - Isi relasi lewat kolom id (`customerId`), bukan `connect`. Nested write hanya `create`/`createMany` pada relasi di `NESTED_CREATES`.
   - Relasi `plan`, `reviewedBy`, dan `user` hanya bisa dibaca dengan `select` kolom biasa.
   - SQL mentah ditolak. Kalau terpaksa, taruh di `src/server`, filter `laundry_id` sendiri, dan beri test.
5. Tabel baru milik laundry wajib punya: `laundryId` (dengan default yang sama seperti tabel lain), FK komposit `(xId, laundryId)` ke induknya, `@@unique([id, laundryId])` jika jadi induk, dan entri di `TENANT_MODELS`. `tests/unit/tenant-policy.test.ts` gagal jika daftarnya tidak cocok dengan schema.
6. FK komposit tidak boleh `onDelete: SetNull`, karena `laundry_id` ikut dikosongkan.
7. Setiap fitur baru yang menyentuh data laundry butuh test bahwa laundry A tidak bisa mengakses data laundry B.

`tenantDb()` hanya mengisolasi tenant. Ia **tidak** memeriksa role dan **tidak** menyaring baris soft-delete (`deletedAt` di `laundries` dan `orders`); keduanya tugas pemanggil.

## Aturan lain

- **Otorisasi:** `requireRole()` di awal setiap server action dan route handler. Proxy (`src/proxy.ts`, nama baru middleware sejak Next.js 16) bukan pengganti. Matriks izin di §6.
- **Input:** validasi Zod di setiap server action. Skema form memetakan string ke string dan harus idempoten, karena divalidasi di client lalu di server.
- **Batas client/server:** kirim id dan `Decimal` sebagai string. Id dari client dibaca dengan `idSchema`.
- **Audit:** perubahan harga, rekening, dan QRIS dicatat di `activity_logs`; lakukan hal yang sama untuk aksi penting lain (§18).
- **Login:** lewat `authClient` (HTTP), bukan `auth.api` di server action, supaya rate limit berlaku.
- **Halaman Masuk dan Daftar:** kedua form hidup di `(auth)/(akun)/layout.tsx` (`AuthExperience`), bukan di halamannya, supaya isian tidak hilang dan bisa beranimasi saat pindah. Panel foto ada di `(auth)/layout.tsx` dan tidak boleh ikut bergerak. Total transisi sekitar 750 ms, pengecualian dari batas 250 ms. `/login` dan `/register` dialihkan ke `/masuk` dan `/daftar`. Isian baru memakai `AuthField`.
- **Uang:** kolom `Decimal(12,2)`. Order dihitung `order-calc.ts` dengan bilangan bulat (rupiah, dan jumlah dalam perseratus), jangan `number` desimal. Client hanya menampilkan pratinjau; server selalu menghitung ulang.
- **Pembayaran:** hanya lewat `recordPayment()`/`deletePayment()`, yang mengunci baris order lalu menghitung ulang `paidAmount` dan `paymentStatus` dari tabel `payments`. Bayar tidak boleh melebihi sisa. Hapus pembayaran khusus owner dan tercatat di `activity_logs`. Order yang sudah dibayar baru bisa dibatalkan setelah pembayarannya dihapus.
- **Omzet** = uang diterima dari tabel `payments` menurut `paidAt`, bukan nilai order. Query pembayaran selalu menyertakan `order: { deletedAt: null }`. Batas hari, minggu (mulai Senin), dan bulan menurut WIB lewat `period.ts`.
- **Hak paket (§10):** cek lewat `plan.ts` di server. Basic: total, per metode, dan daftar transaksi. Pro dan masa coba: rincian dan filter per kasir (`fullReports`) serta ekspor (`export`). Kasir tidak melihat omzet (§6).
- **Status langganan** dihitung dari `endsAt` oleh `effectiveStatus()`; `currentSubscription()` sudah memakainya. Kolom `status` baru diperbarui worker tiap jam, jadi jangan dipakai langsung untuk memutuskan akses.
- **Mode baca saja (§7.6):** 3 hari setelah berakhir, `requireTenant()` menolak semua perubahan. Pakai `requireTenantRead()` hanya untuk membaca atau aksi yang harus tetap jalan (bayar langganan, putuskan WhatsApp, keluarkan kasir). Laundry `suspended` ditolak di keduanya dan diarahkan ke `/akun-nonaktif`.
- **Bukti bayar langganan:** paket dan harga dihitung server, hanya satu yang boleh menunggu. Hanya admin yang mengubah langganan. Filenya berawalan `proof-` dan hanya dilayani `/api/proofs/[id]` (admin dan owner pengirim), tidak pernah lewat `/api/files`.
- **Aksi admin** memakai `requireAdmin()`, mengunci baris laundry, dan mencatat `admin.*` di `activity_logs`. Perubahan paket tidak tercatat karena `activity_logs` wajib punya laundry.
- **Pengingat langganan** H-7, H-3, H-0 tercatat di `subscriptions.last_reminder` (dikosongkan saat diperpanjang). Email selalu; WhatsApp hanya jika `PLATFORM_WA_TOKEN` diisi, dari nomor LaundryKu, bukan nomor laundry.
- **PDF laporan:** jangan pasang `lineHeight` di `<Page>` (react-pdf gagal di dokumen panjang), tulis `fontSize` di sebelah `lineHeight`, dan pecah tabel panjang menjadi beberapa `<Page>` (waktunya kuadratik). Batasnya 2.000 baris; Excel tidak dibatasi.
- **Akun kasir:** `actions/staff.ts` memakai `prisma` mentah karena `accounts` dan `sessions` tertutup di `tenantDb()`, jadi setiap query wajib menyaring `laundryId` dan role `cashier`. Kasir masuk dengan nomor WA atau email; tanpa email diisi alamat `@tanpa-email.invalid` (tampilkan lewat `visibleEmail()`). Kasir dinonaktifkan, bukan dihapus.
- **Nota:** halaman cetak dan PDF memakai `getReceipt()` yang sama. `@page` tidak punya tinggi otomatis, jadi `PrintButton` mengukurnya.
- **Nomor HP:** normalisasi ke `628xx` sebelum disimpan.
- **Order:** nama dan harga layanan disalin ke `order_items`. Kode nota hanya dari `nextOrderCode()` di dalam transaksi. Status hanya diubah lewat `changeOrderStatus()`/`cancelOrder()`, yang memeriksa `canChangeStatus()` dan mencatat `order_status_logs`. Update order memakai syarat status atau `updatedAt` lama supaya perubahan bersamaan tidak saling menimpa.
- **WhatsApp:** tidak pernah dikirim di dalam request. Pola wajib: `createMessages(tx, event, ids)` di dalam transaksi pemicu, lalu `enqueueMessages(ids)` setelah transaksi selesai. Tabel `notifications` adalah sumber kebenaran; job yang hilang (Redis mati) disusulkan `requeueStuck()`.
- **Aturan kirim** ada di `deliver()`: opt-out, pesan usang, umur maksimal 24 jam, jeda acak 2–5 detik, dan 200 pesan/jam per laundry. Percobaan ulang 1, 5, 15 menit. Fonnte tidak punya kunci idempotensi, jadi pesan bisa terkirim dua kali jika koneksi putus tepat setelah diterima Fonnte.
- **Gateway:** kode lain hanya mengenal `WhatsAppGateway`. `WHATSAPP_GATEWAY=fake` mencetak pesan di terminal worker (token berisi "putus" = nomor terputus, "salah" = token ditolak). "Terkirim" berarti diterima Fonnte, belum tentu sampai ke pelanggan.
- **Pengingat ambil** hanya untuk Pro dan masa coba (`plans.features.autoReminders`), dan tidak untuk cucian yang selesai lebih dari 30 hari lalu.
- **Worker** tidak punya sesi. Kode di `services/whatsapp` boleh memakai `prisma` mentah, tetapi `laundryId` harus dari baris database dan tulisan ke data laundry lewat `tenantDb()` bila memungkinkan.
- **Rahasia:** `device_token` dienkripsi AES-256-GCM dan terikat ke laundry-nya (`sealToken()`/`openToken()`); jangan dicatat di log atau dikirim ke client. Rahasia tidak boleh berawalan `NEXT_PUBLIC_`.
- **Waktu:** disimpan sebagai `timestamptz`, ditampilkan dalam WIB. Sesi database dikunci ke UTC di `prisma.ts` karena adapter-pg v7 membuang offset; jangan dihapus.
- **UI:** Bahasa Indonesia sehari-hari, mobile-first 360 px, target sentuh ≥ 44 px (Button, Input, dan Select sudah disesuaikan; komponen shadcn baru biasanya lebih kecil), warna dari token di `globals.css`.
- **Halaman depan:** harga dari tabel `plans`, jangan ditulis tangan. Tidak ada testimoni, angka, atau fitur karangan; setiap klaim harus cocok dengan aplikasi. Gerak hanya di `motion.tsx` dan `marketing.css`: `transform`/`opacity`, mati saat `prefers-reduced-motion`, dan isi tetap terbaca tanpa skrip. GSAP hanya untuk halaman ini, khusus gerak gulir, dan dimuat belakangan; Motion untuk menu dan FAQ. Jangan pakai keduanya di elemen yang sama. Hanya bagian Fitur yang berhenti saat digulir, dan hanya di laptop. Foto asli milik pemilik, jangan diganti gambar buatan. Teks hero jangan dipudarkan (menunda LCP).
- **ID** bertipe `bigint`. Better Auth mengembalikannya sebagai string; `getSession()` milik kita sudah mengubahnya.
- **Migrasi** yang sudah di-commit jangan diubah; buat migrasi baru.

## Perbedaan dari PRD

- Next.js 16, bukan 15 (§11.1). Yang disebut middleware di PRD ditulis sebagai `src/proxy.ts`.
- `laundry_id` ditambahkan ke `order_items`, `order_status_logs`, dan `subscription_payments`. §12.1 mewajibkannya, tabel §13.2 belum mencantumkan.
- Hash password ada di `accounts.password` (bawaan Better Auth), tidak ada `users.password`.
- `notifications.event` punya nilai tambahan `subscription_reminder` (§15.1).
- `wa_devices` unik per laundry dan punya `next_send_at` (giliran kirim).
- `subscription_payments` mendapat `plan_id` (owner bisa pindah paket saat membayar) dan `subscriptions` mendapat `last_reminder`.
- Rekening LaundryKu ada di env (`BILLING_*`), bukan di database.
- `created_at` ditambahkan di `subscription_payments` dan `notifications`.
- Pendaftaran bawaan Better Auth dimatikan. Owner mendaftar lewat `registerLaundry()` (laundry + user + trial).
- `users.phone` unik karena dipakai untuk login. `laundries` mendapat `opening_hours` (F2), `onboarded_at`, serta `invoice_period` dan `invoice_sequence` (penghitung kode nota, mulai dari 1 tiap bulan).
- Halaman depan mengikuti brief pemilik (Desember 2026), bukan susunan §16: tujuh bagian, tanpa kalkulator dan tabel perbandingan, tanpa Lenis. Judul memakai animasi CSS, bukan SplitText. "Lihat Demo" menggulir ke Fitur karena demo publik belum ada.
- Halaman depan hanya menampilkan Basic dan Pro. Enterprise dari brief dihapus atas keputusan pemilik.
- Grafik dasbor dibuat sendiri (`revenue-chart.tsx`), tanpa Recharts dan TanStack Table (§11).
- Kasir bisa melihat halaman Layanan (§6), walau §14.2 menulisnya khusus owner.
- Prisma ditahan di v7 karena Better Auth 1.7 belum mendukung v8.

## Ditunda ke sprint lain

- WAHA tidak dibuat (keputusan: Fonnte saja).
- Unggah bukti transfer oleh pelanggan (F8.6, P1, khusus Pro): belum dibuat. Kanban (F5.8, P1) belum dibuat.
- Halaman `/syarat` dan `/privasi` baru berisi keterangan "masih disusun"; isi naskahnya sebelum dibuka untuk umum. Persetujuan di form daftar belum disimpan di database. Testimoni menunggu laundry percontohan: isi `TESTIMONIALS` di `content.ts`, lalu bagian dan menunya muncul sendiri.
- PWA (F13), masuk sebagai owner oleh admin (impersonate, P1): belum dibuat. Laporan status terkirim dari webhook Fonnte: belum dibuat.
- Sebelum produksi (Sprint 7): `Dockerfile.worker` (`tsx` masih devDependency), kosongkan `WHATSAPP_GATEWAY`, isi `ENCRYPTION_KEY`, `SMTP_URL`, dan `BILLING_*`, pindahkan `storage.ts` ke S3/R2 atau volume permanen, dan pastikan reverse proxy menimpa `X-Forwarded-For` karena rate limit bergantung padanya.
