# Proposal redesign per halaman

Nomor A-xx merujuk ke [UX_AUDIT.md](UX_AUDIT.md). Tanda **[Baca]** berarti butuh query baca tambahan, tanpa mengubah database atau aturan bisnis; pilihan tanpa perubahan itu selalu disebutkan. Gambar adalah rancangan statis yang meniru data contoh lokal ([mockup.html](mockup.html)), bukan kode aplikasi.

## Kerangka bersama

- Menu samping navy di laptop, bilah bawah dengan tombol **Baru** di HP.
- Kepala halaman: judul, keterangan pendek, satu tindakan utama di kanan.
- Hak akses tidak berubah: menu yang tidak boleh dibuka tidak ditampilkan, dan server tetap menolak.

![Rancangan versi HP](images/hp.webp)

## 1a. Beranda pemilik

![Beranda pemilik](images/beranda-pemilik.webp)

- **Masalah desain:** tujuh kartu berwarna yang setara (A-12). **Usability:** masalah mendesak tidak tampil (A-04), panduan awal terkubur (A-28).
- **Hierarki:** (1) uang masuk hari ini, (2) jumlah per tahap, (3) perlu ditangani, (4) layanan terlaris dan grafik.
- **Komponen:** `StatStrip` ×2, daftar tindakan, grafik yang sudah ada.
- **Interaksi:** setiap angka membuka daftar yang sesuai. "Perlu ditangani" hanya memuat baris yang ada isinya; jika kosong tertulis "Semua cucian sesuai jadwal". Selama persiapan laundry belum selesai, panduannya berada paling atas.
- **Data:** omzet, jumlah per tahap, siap diambil, dan piutang sudah tersedia. Baris "lewat estimasi" dan nama pelanggan **[Baca]**. Tanpa itu, daftar tampil dengan dua baris angka.
- **HP:** satu kolom; uang hari ini besar, minggu dan bulan ini satu baris.
- **Dipertahankan:** omzet, piutang, grafik, layanan terlaris, peringatan WhatsApp, sisa langganan (pindah ke menu Langganan dan banner 7 hari terakhir).

## 1b. Beranda kasir

![Beranda kasir](images/beranda-kasir.webp)

- **Masalah:** hanya empat angka, lalu layar kosong (A-13).
- **Hierarki:** (1) cari pelanggan yang datang, (2) Order baru, (3) jumlah per tahap, (4) perlu ditangani, (5) antrean menurut estimasi terdekat.
- **Interaksi:** pencarian membuka daftar Order dengan kata kunci itu.
- **Data:** antrean **[Baca]**. Tanpa itu, tampil pencarian dan jumlah per tahap.
- **Tetap berlaku:** kasir tidak melihat omzet.

## 2a. Daftar order

![Daftar order dengan drawer](images/order-daftar.webp)

- **Masalah desain:** baris tiga lapis tanpa kolom (A-14). **Usability:** A-01, A-02, A-04, A-05, A-06, A-11, A-19, A-21.
- **Layout:** pencarian dan Filter dalam satu baris, tab tahap, lalu tabel.
- **Tab:** Berjalan, Diterima, Dicuci, Disetrika, Selesai, Riwayat (Diambil dan Dibatalkan). "Berjalan" dan "Riwayat" **[Baca]**. Tanpa itu, tab tetap satu per status dan awalnya Diterima.
- **Urutan:** yang terlambat dulu, lalu estimasi terdekat; Riwayat dari yang terbaru **[Baca]**.
- **Kolom:** pilih, pelanggan + kode, cucian, estimasi, status, total, bayar.
- **Detail:** di laptop, baris membuka drawer dan alamatnya menjadi `/app/orders?order=ID`, jadi bisa dibagikan dan tombol kembali bekerja. _Intercepting route_ tidak dipakai karena ikut menangkap `/app/orders/create`.
- **Massal:** bilah melayang "3 dipilih" + tindakan. Tanda selesai menyebut jumlah pesan WhatsApp; tanda diambil menyebut jumlah yang belum lunas. Aturan "semua atau tidak sama sekali" tetap.
- **HP:** kartu ringkas tanpa kotak centang. "Pilih" di dalam menu Filter mengaktifkan mode massal.
- **Dipertahankan:** semua filter sekarang, pilihan massal, paging, dan filter di alamat halaman.

## 2b. Order baru dan ubah order

![Order baru](images/order-baru.webp)

- **Masalah:** daftar pelanggan memakan layar (A-09), Enter menyimpan (A-07), isian mudah hilang (A-08).
- **Layout laptop:** kiri pelanggan dan layanan, kanan ringkasan yang selalu terlihat. **HP:** satu kolom, total dan tombol menempel di bawah; menu bawah disembunyikan di layar ini.
- **Alur:** ketik nama atau nomor → pilih atau tambah baru → isi berat → simpan.
- **Dua tombol simpan:** "Simpan dan terima bayaran" membuka pembayaran, "Simpan, bayar nanti" langsung ke detail. Keduanya memakai aksi simpan yang sama seperti sekarang.
- **Layanan:** yang belum dipilih memakai tombol Tambah; yang dipilih menjadi − jumlah +. Untuk kg, tombol − dan + mengikuti pembulatan berat laundry.
- **Diskon dan catatan** terlipat sampai dibutuhkan, dan terbuka otomatis jika sudah berisi.
- **Dipertahankan:** minimal order, pembulatan, diskon rupiah atau persen, catatan, pelanggan baru tanpa pindah layar, dan hitung ulang di server.

## 2c. Detail order

Satu isi yang sama untuk drawer laptop dan halaman HP:

```
Bambang Irawan                              [x]
LD-2612-0049, 0812-0000-0111
[WhatsApp] [Nota] [Ubah]
-----------------------------------------------
Disetrika                    Lewat 25 Des 12.53
====  ====  ====  ----  ----
Kilat 6 Jam, 4 kg x Rp12.000          Rp48.000
Sisa tagihan                          Rp48.000
> Riwayat dan pesan WhatsApp
> Koreksi pemilik                (pemilik saja)
-----------------------------------------------
[ Tandai selesai ]
  Pelanggan langsung dikabari lewat WhatsApp
[ Catat pembayaran Rp48.000 ]
```

**Tindakan utama mengikuti keadaan** (A-17):

| Keadaan                        | Tombol utama      | Tombol kedua                                 |
| ------------------------------ | ----------------- | -------------------------------------------- |
| Diterima                       | Mulai cuci        | Catat pembayaran                             |
| Dicuci                         | Mulai setrika     | Tandai selesai; pembayaran di bagian tagihan |
| Disetrika                      | Tandai selesai    | Catat pembayaran                             |
| Selesai, belum lunas           | Terima pembayaran | Tandai diambil (dengan peringatan A-01)      |
| Selesai, lunas                 | Tandai diambil    | –                                            |
| Diambil, belum lunas           | Terima pembayaran | –                                            |
| Diambil lunas, atau dibatalkan | –                 | –                                            |

- Tombol WhatsApp membuka chat biasa (`wa.me`); "Kirim nota" lewat Fonnte tetap ada di bagian pesan.
- Koreksi: untuk order yang sudah dibayar, "Batalkan order" menjelaskan bahwa pembayarannya harus dihapus dulu (A-20).
- **Dipertahankan:** riwayat status, daftar pembayaran, hapus pembayaran, kirim ulang pesan, salin link status, alasan batal.

## 2d. Pembayaran dan nota

- Tagihan besar, pilihan cara bayar, uang diterima dengan tombol cepat (uang pas dan pecahan terdekat), kembalian besar. Jumlah bayar baru muncul lewat "Bayar sebagian (DP)".
- Setelah tersimpan, isi dialog menjadi layar berhasil (A-10): kembalian, **Cetak nota**, Kirim WhatsApp, Order baru, Tutup.
- Nota tetap 58 mm, dengan QR dan PDF yang sama.

## 3. Pelanggan

- **Masalah desain:** avatar warna-warni lebih menonjol daripada datanya. **Usability:** daftar hanya nama dan nomor, tidak membantu mengenali pelanggan yang berutang.
- **Layout laptop:** tabel Nama, Nomor, Order terakhir, Belum lunas, dan tombol Order baru saat baris disorot. Dua kolom terakhir **[Baca]**. Tanpa itu: Nama, Nomor, Alamat, Keterangan.
- **Detail:** kepala dengan nomor yang bisa di-chat, strip Total belanja dan Jumlah order, lalu riwayat dengan status bayar.
- **HP:** seperti sekarang, dengan avatar netral.
- **Dipertahankan:** pencarian nama dan nomor, alamat, catatan, tidak dikirimi WhatsApp.

## 4. Laporan

```
Laporan                                    [Ekspor v]
[Hari ini][Minggu ini][Bulan ini][Bulan lalu] [1-26 Des] [Filter]
+---------------------------------------------------+
| Uang diterima Rp1.704.300, 46 pembayaran          |
| Tunai 845.100 | QRIS 481.550 | Transfer 377.650   |
| [==========tunai=========][===qris===][=transfer=]|
+---------------------------------------------------+
| Per penerima (Pro) | Transaksi: Waktu, Pelanggan, |
|                    | Metode, Penerima, Jumlah     |
```

- **Masalah desain:** empat kartu besar untuk satu penjumlahan. **Usability:** transaksi baru terlihat setelah 1.312 px di HP (A-24).
- **Interaksi:** periode adalah pilihan utama; metode dan penerima di Filter. Menekan metode atau nama penerima menyaring transaksi.
- **HP:** ringkasan satu blok, per penerima terlipat, transaksi segera menyusul.
- **Dipertahankan:** batas fitur Basic dan Pro, ekspor PDF dan Excel, tautan ke Piutang. Basic melihat keterangan singkat fitur Pro, bukan tombol terkunci.

## 5. Layanan

- **Masalah:** durasi dan minimal order menyatu dalam kalimat (A-36); sakelar aktif berdekatan dengan tombol ubah.
- **Layout laptop:** tabel Nama, Harga, Durasi, Minimal, Aktif, Ubah. Nonaktif di kelompok bawah dengan teks redup.
- **Interaksi:** tambah dan ubah lewat dialog. Mematikan layanan menampilkan keterangan "Tidak muncul di order baru, order lama tetap".
- **HP:** harga di kanan nama; ubah dengan menekan baris, sakelar di dalam form ubah dan di baris.
- **Kasir:** tabel yang sama tanpa kolom Aktif dan Ubah.

## 6. Karyawan

- **Masalah:** tiga tombol setara di detail, termasuk Nonaktifkan; batas paket tanpa jalan keluar (A-35).
- **Layout:** tabel Nama, Kontak, Terakhir masuk, Status. Detail: strip aktivitas bulan ini, aktivitas terbaru, dan menu tindakan (Ubah, Ganti password, lalu Nonaktifkan terpisah garis).
- **Interaksi:** setelah membuat akun, tampilkan cara masuk (nomor atau email) untuk disampaikan ke kasir, **tanpa** menampilkan ulang passwordnya.
- **Dipertahankan:** nonaktif bukan hapus, sesi langsung keluar, batas kasir per paket.

## 7. Langganan

- **Masalah desain:** status, pilihan paket, bayar, dan bukti menyatu dalam satu kolom panjang. Alurnya sendiri sudah wajar.
- **Layout laptop:** kiri tiga langkah (paket, bayar, bukti), kanan ringkasan yang menempel: paket, lama, jumlah, dan **berlaku sampai**. Perkiraan tanggal harus memakai aturan `renewedEnd()` yang sudah ada.
- **Interaksi:** langkah berikutnya terbuka setelah langkah sebelumnya dipilih. Bukti yang dipilih tampil sebagai gambar kecil sebelum dikirim.
- **Dipertahankan:** satu bukti menunggu, alasan ditolak, riwayat, tenggang 3 hari.

## 8. Pengaturan

```
Pengaturan
[Profil usaha]   | Profil usaha
[Pembayaran  ]   | Logo, nama, nomor, alamat, jam buka
[Nota        ]   |
[WhatsApp   *]   | [Simpan]  muncul saat ada perubahan
```

- **Masalah:** satu halaman panjang dengan tiga tombol simpan (A-23), perubahan hilang tanpa peringatan (A-08).
- **Layout:** submenu kiri di laptop; di HP daftar menu, lalu satu halaman per topik. Titik penanda jika WhatsApp terputus.
- **Interaksi:** Nota menampilkan contoh nota di samping form. WhatsApp: sambungan dulu, isi pesan dilipat, riwayat di tab sendiri.
- **Dipertahankan:** semua isian, unggah logo dan QRIS, QR dan kode sambungan, sakelar per pesan, teks bawaan, kirim ulang.

## Halaman pendukung

- **Piutang:** menu sendiri. Tabel Pelanggan, Order, Sejak, Status, Sisa, dan tombol _Tagih_ yang membuka chat WhatsApp berisi teks siap kirim (nomor pelanggan **[Baca]**). Pengguna tetap menekan kirim sendiri.
- **Panduan awal:** empat langkah sekarang dipertahankan, kepala mengikuti gaya baru.
