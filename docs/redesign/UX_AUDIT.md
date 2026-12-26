# Audit UX aplikasi LaundryKu

Tanggal: 26 Desember 2026. Versi yang diaudit: commit `627bcb2`. Lingkup: seluruh layar `/app` untuk pemilik dan kasir, termasuk nota dan panduan awal. Landing page, halaman masuk, dan panel admin tidak termasuk.

## 1. Kesimpulan

Fondasinya sehat: tidak ada halaman yang meluber, target sentuh dan kontras umumnya memenuhi syarat, dan pesan kesalahan memakai bahasa sehari-hari. Masalah utamanya bukan warna, melainkan **aplikasi belum menuntun pekerjaan**:

1. **Pengaman tindakan penting kurang.** Cucian belum lunas bisa ditandai diambil tanpa peringatan, "Tandai selesai" langsung mengirim WhatsApp tanpa diberitahukan, dan kasir tidak bisa membatalkan salah tekan.
2. **Yang mendesak tidak terlihat.** Order lewat estimasi hanya berupa teks merah kecil di dalam daftar yang diurutkan dari yang terbaru.
3. **Daftar order dikuasai pekerjaan lama.** Di data contoh, 83 dari 91 order di tampilan awal sudah diambil atau dibatalkan. Hanya 8 yang masih berjalan.
4. **Setiap angka berteriak sama keras.** Beranda memakai 7 kartu dengan 5 warna, sehingga warna tidak lagi bermakna.
5. **Ruang laptop terbuang.** Semua daftar memakai susunan HP yang dilebarkan, dan komponen tabel yang sudah ada tidak dipakai di layar aplikasi mana pun.

Jumlah temuan: 1 Critical, 10 High, 17 Medium, 8 Low.

## 2. Cara memeriksa

- Membaca kode seluruh halaman, komponen aplikasi, komponen dasar, dan aturan server untuk order.
- Membuka 17 layar pemilik dan 10 layar kasir pada lebar 1440, 768, dan 390 px dengan akun contoh lokal.
- Mengukur otomatis: luberan, kontras teks isi, ukuran target, `id` ganda, dan jumlah `h1`. Teks di atas gradien, pita, dan elemen nonaktif tidak ikut terukur.
- Mencoba tombol Enter, menutup dialog, berpindah menu saat form terisi, pencarian, dan pilihan massal **tanpa menyimpan data**.

**Batas audit:** belum diuji dengan pemilik atau kasir sungguhan, pembaca layar, printer termal, maupun jaringan lambat. Perilaku setelah data tersimpan (misalnya menandai diambil) dibaca dari kode, tidak dijalankan. Frekuensi masalah adalah perkiraan dari alur kerja, bukan data pemakaian.

**Tingkat keparahan:** _Critical_ dapat menyebabkan kerugian uang atau salah langkah yang sulit ditarik. _High_ mengganggu pekerjaan harian. _Medium_ memperlambat atau membingungkan. _Low_ soal kerapian.

## 3. Peta layar dan hak akses

| Layar                                     | Route                                       | Pemilik                           | Kasir                                      |
| ----------------------------------------- | ------------------------------------------- | --------------------------------- | ------------------------------------------ |
| Beranda                                   | `/app`                                      | Omzet, operasional, grafik        | Empat angka operasional                    |
| Order: daftar, baru, detail, ubah         | `/app/orders…`                              | Penuh, termasuk koreksi dan batal | Tanpa koreksi, batal, dan hapus pembayaran |
| Nota                                      | `/app/orders/[id]/receipt`                  | Ya                                | Ya                                         |
| Piutang                                   | `/app/payments/receivables`                 | Ya, ekspor jika Pro               | Ya, tanpa ekspor                           |
| Pelanggan: daftar, detail                 | `/app/customers…`                           | Ya                                | Ya                                         |
| Layanan                                   | `/app/services`                             | Ubah                              | Lihat saja                                 |
| Laporan                                   | `/app/reports`                              | Ya, rincian dan ekspor jika Pro   | Dialihkan ke Beranda                       |
| Karyawan, Langganan, Pengaturan, WhatsApp | `/app/staff`, `/subscription`, `/settings…` | Ya                                | Dialihkan ke Beranda                       |
| Panduan awal                              | `/app/onboarding`                           | Ya                                | Tidak                                      |

Pengalihan kasir dari lima halaman khusus pemilik sudah dicoba dan bekerja. Pembatasan yang sama diperiksa lagi di server, dan **harus tetap begitu** setelah redesign.

## 4. Temuan

Kolom "Jenis": **UI** = cukup mengubah tampilan. **Baca** = perlu mengubah cara mengambil data (query baca), tanpa mengubah database atau aturan bisnis. Jenis Baca butuh izin Anda karena brief melarang perubahan backend.

### 4.1 Critical

| ID   | Masalah dan bukti                                                                                                                                                                          | Dampak                                                                                                     | Frekuensi | Rekomendasi                                                                                                                                                 | Jenis |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| A-01 | **Cucian belum lunas bisa ditandai "Diambil" tanpa peringatan**, satu per satu maupun massal. `changeOrderStatus()` tidak memeriksa pembayaran, dan tombolnya tidak menyebut sisa tagihan. | Barang keluar, uang belum diterima. Order tetap tercatat di Piutang, tetapi penagihannya jadi lebih sulit. | Harian    | Dialog "Belum lunas Rp…": _Terima pembayaran_ sebagai pilihan utama, _Tetap serahkan_ sebagai pilihan kedua. Untuk massal, sebut jumlah order dan totalnya. | UI    |

### 4.2 High

| ID   | Masalah dan bukti                                                                                                                                                                                                   | Dampak                                                                      | Frekuensi                    | Rekomendasi                                                                                              | Jenis |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------- | ----- |
| A-02 | **"Tandai selesai" langsung mengantrekan WhatsApp** ke pelanggan (jika nomor laundry tersambung), dan tombolnya tidak mengatakan itu. Berlaku juga untuk massal dan koreksi pemilik.                                | Pelanggan datang padahal cucian belum siap. Pesan tidak bisa ditarik.       | Harian                       | Keterangan di dekat tombol; konfirmasi untuk tindakan massal dengan jumlah penerima.                     | UI    |
| A-03 | **Kasir tidak bisa membatalkan salah tekan status.** Kasir hanya boleh maju; koreksi khusus pemilik. Tidak ada petunjuk harus berbuat apa.                                                                          | Pekerjaan berhenti menunggu pemilik.                                        | Mingguan                     | Sekarang: jelaskan "minta pemilik mengoreksi". Nanti: tombol Urungkan (lihat C-02 di rekomendasi fitur). | UI    |
| A-04 | **Order lewat estimasi tidak bisa disaring** dan tidak muncul di Beranda. Daftar diurutkan dari order terbaru, jadi yang terlambat makin ke bawah.                                                                  | Janji ke pelanggan terlewat.                                                | Harian                       | Kelompok "Perlu ditangani" di Beranda; yang terlambat berada paling atas di daftar.                      | Baca  |
| A-05 | **Tampilan awal Order memuat semua riwayat.** 83 dari 91 baris contoh sudah tidak perlu dikerjakan.                                                                                                                 | Harus menyaring setiap kali membuka.                                        | Setiap kunjungan             | Tab awal "Berjalan", riwayat dipisah.                                                                    | Baca  |
| A-06 | **Pencarian Order tidak mengenali nomor HP.** Mencari "0812" menghasilkan 0 order, padahal pencarian Pelanggan bisa.                                                                                                | Kasir harus lewat menu Pelanggan saat orang datang mengambil.               | Harian                       | Satu pencarian untuk nama, nomor HP, dan kode nota.                                                      | Baca  |
| A-07 | **Enter di kolom jumlah langsung menyimpan order.** Sudah dicoba: menekan Enter setelah mengisi berat menjalankan simpan. Jika pelanggan sudah dipilih, order tersimpan dan pesan "Order diterima" ikut diantrekan. | Order belum lengkap terkirim ke pelanggan. Kasir tidak bisa membatalkannya. | Mingguan, terutama di laptop | Enter berpindah ke isian berikutnya; simpan hanya lewat tombol.                                          | UI    |
| A-08 | **Isian hilang tanpa peringatan.** Dicoba pada dialog Tambah pelanggan (klik area luar), form Order baru, dan Pengaturan (pindah menu): semuanya terbuang.                                                          | Mengetik ulang di depan pelanggan.                                          | Mingguan                     | Klik luar tidak menutup dialog yang sudah diisi; konfirmasi "Buang perubahan?" saat pindah.              | UI    |
| A-09 | **Order baru dimulai dengan daftar pelanggan menurut abjad**, sehingga di HP kolom layanan baru mulai di 639 px, sebagian tertutup panel total.                                                                     | Menggulir di setiap order.                                                  | Setiap order                 | Kosong sampai diketik, atau hanya 3 pelanggan. Setelah dipilih, bagian ini menyusut satu baris.          | UI    |
| A-10 | **Setelah bayar, alur berhenti.** Dialog tertutup dan kasir harus mencari sendiri tombol Nota, lalu Cetak, lalu kembali, lalu Order baru.                                                                           | Tambahan sekitar 4 tekan per pelanggan.                                     | Setiap order                 | Layar berhasil: kembalian, _Cetak nota_, _Kirim WhatsApp_, _Order baru_.                                 | UI    |
| A-11 | **Filter Order di HP menghabiskan layar.** Order pertama baru muncul di 468 px dari 844 px.                                                                                                                         | Hanya 2 sampai 3 order terlihat.                                            | Setiap kunjungan             | Tanggal dan pembayaran masuk ke lembar Filter, dengan jumlah filter aktif.                               | UI    |

### 4.3 Medium

| ID   | Masalah dan bukti                                                                                                                                     | Rekomendasi                                                                                          | Jenis |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----- |
| A-12 | Beranda: 7 kartu, 5 warna, gradien. "Minggu ini" toska dan "Bulan ini" ungu tanpa arti, dan ungu sama dengan status Disetrika.                        | Satu strip angka netral; warna hanya untuk status dan masalah.                                       | UI    |
| A-13 | Beranda kasir hanya 4 kartu dan sisanya kosong.                                                                                                       | Pencarian, antrean kerja, dan yang perlu ditangani.                                                  | Baca  |
| A-14 | Daftar panjang memakai susunan HP di laptop: mata harus menyeberang sekitar 900 px dari nama ke nominal. `ui/table.tsx` hanya dipakai di style guide. | Tabel di layar ≥ 1024 px, kartu di HP.                                                               | UI    |
| A-15 | Isi dibatasi 1024 px (`max-w-5xl`), sementara bilah atas laptop hanya berisi menu akun.                                                               | Lebar per jenis halaman; menu akun pindah ke menu samping.                                           | UI    |
| A-16 | Piutang tidak ada di menu, dan saat dibuka **tidak ada menu yang aktif**. Hanya bisa dicapai dari Beranda, Order, dan Laporan.                        | Jadikan menu sendiri.                                                                                | UI    |
| A-17 | Detail order memuat 5 sampai 6 kartu berurutan. Status dan pembayaran sama-sama memakai tombol utama besar.                                           | Satu tindakan utama sesuai keadaan; riwayat dan koreksi dilipat.                                     | UI    |
| A-18 | Nomor pelanggan di detail order hanya teks, tidak bisa ditekan untuk telepon atau chat.                                                               | Tombol WhatsApp (`wa.me`) dan telepon.                                                               | UI    |
| A-19 | Order selesai menampilkan "Masuk 21 Des", bukan sejak kapan siap diambil, walau `doneAt` tersimpan.                                                   | "Siap sejak …".                                                                                      | Baca  |
| A-20 | Membatalkan order yang sudah dibayar ditolak **setelah** alasan diketik dan dikirim.                                                                  | Beri tahu di awal, dan arahkan ke pembayarannya.                                                     | UI    |
| A-21 | Pesan "tidak ada hasil" tidak punya tombol hapus filter. Tombol silang hanya menghapus tanggal.                                                       | "Hapus semua filter".                                                                                | UI    |
| A-22 | Pilihan filter aktif berbeda: biru penuh di Order, biru muda di Laporan.                                                                              | Satu komponen tab atau filter.                                                                       | UI    |
| A-23 | Pengaturan di HP sepanjang 2.358 px dengan tiga tombol simpan terpisah.                                                                               | Submenu: Profil, Pembayaran, Nota, WhatsApp.                                                         | UI    |
| A-24 | Laporan di HP sepanjang 3.407 px; daftar transaksi baru mulai di 1.312 px.                                                                            | Ringkasan satu blok, transaksi segera menyusul.                                                      | UI    |
| A-25 | Kerangka muat sama untuk semua halaman dan tidak punya pita biru, begitu juga layar gagal muat. Kepala halaman tampak meloncat.                       | Hilangkan pita; kerangka menurut bentuk isi.                                                         | UI    |
| A-26 | Tombol tutup dialog berukuran 16×16 px.                                                                                                               | Area sentuh 44 px.                                                                                   | UI    |
| A-27 | Estimasi dihitung persis dari jam order (`waktu masuk + durasi`), sehingga bisa jatuh saat tutup, misalnya 06.51 dengan jam buka 07.00.               | Tampilkan hari dulu, jam sebagai pelengkap. Pembulatan ke jam buka adalah aturan bisnis, lihat C-03. | UI    |
| A-28 | Panduan persiapan laundry baru berada paling bawah di Beranda, di bawah grafik yang masih kosong.                                                     | Letakkan paling atas selama belum selesai.                                                           | UI    |

### 4.4 Low

| ID   | Masalah dan bukti                                                                                               | Rekomendasi                                                             | Jenis |
| ---- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ----- |
| A-29 | "Diambil" memakai hijau tua pekat, menjadi label paling mencolok padahal pekerjaannya selesai.                  | Netral bergaris tepi.                                                   | UI    |
| A-30 | "Belum bayar" dan "Dibatalkan" memakai merah yang sama.                                                         | Amber untuk belum bayar; merah hanya untuk terlambat, batal, dan gagal. | UI    |
| A-31 | Garis tepi isian `#CBD5E1` di atas putih hanya 1,48:1, di bawah acuan 3:1 untuk batas kontrol.                  | `#7F8EA3` (3,33:1).                                                     | UI    |
| A-32 | Teks abu-abu di atas biru muda (paket terpilih) 4,04:1, dan "Belum ada" pada kotak gambar 4,34:1.               | Abu-abu lebih gelap `#526077`.                                          | UI    |
| A-33 | Tautan nama pelanggan di detail order dan riwayat WhatsApp setinggi 21 px.                                      | Perbesar area sentuh.                                                   | UI    |
| A-34 | Paging ditulis tiga kali, bagian berjudul dua kali, dan gaya kartu yang sama disalin di 25 tempat pada 16 file. | Satu komponen bersama.                                                  | UI    |
| A-35 | "Batas kasir tercapai" menyarankan pindah paket tanpa tautan ke Langganan.                                      | Tambahkan tombol.                                                       | UI    |
| A-36 | Layanan menampilkan durasi dan minimal order sebagai satu kalimat; sulit dibandingkan antar baris.              | Kolom terpisah di laptop.                                               | UI    |

## 5. Ringkasan per halaman

| Halaman         | Terlalu padat | Sulit ditemukan                                           | Langkah berlebih atau rawan salah        | Layar kecil                    |
| --------------- | ------------- | --------------------------------------------------------- | ---------------------------------------- | ------------------------------ |
| Beranda pemilik | A-12          | A-04, A-28                                                | –                                        | 6 kartu memenuhi layar pertama |
| Beranda kasir   | –             | A-13                                                      | Harus pindah halaman untuk mulai bekerja | Setengah layar kosong          |
| Order           | A-05          | A-04, A-06, A-19                                          | A-01, A-02, A-21                         | A-11                           |
| Order baru      | A-09          | –                                                         | A-07, A-08, A-10                         | A-09                           |
| Detail order    | A-17          | A-18                                                      | A-01, A-02, A-03, A-20                   | Tindakan bayar di 603 px       |
| Pelanggan       | –             | Tidak terlihat siapa yang berutang atau lama tidak datang | A-08                                     | Baik                           |
| Laporan         | A-24          | –                                                         | A-22                                     | A-24                           |
| Piutang         | –             | A-16                                                      | Tidak bisa menagih dari daftar           | Baik                           |
| Layanan         | –             | A-36                                                      | –                                        | Baik                           |
| Karyawan        | –             | A-35                                                      | –                                        | Baik                           |
| Langganan       | –             | –                                                         | Tiga langkah sudah wajar                 | A-32                           |
| Pengaturan      | A-23          | WhatsApp di paling bawah                                  | A-08                                     | A-23                           |

## 6. Keadaan muat, kosong, gagal, dan berhasil

| Keadaan         | Sekarang                                                        | Penilaian                                                                                 |
| --------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Memuat          | Satu kerangka untuk semua halaman; daftar meredup saat disaring | Ada, belum sesuai bentuk (A-25)                                                           |
| Kosong          | Judul, penjelasan, dan tombol yang relevan                      | Baik, kecuali hasil filter (A-21)                                                         |
| Gagal           | Halaman coba lagi, pesan di isian, dan toast untuk koneksi      | Baik. Pesan halaman selalu menyalahkan internet, walau penyebabnya bisa lain              |
| Berhasil        | Toast                                                           | Cukup untuk hal kecil, kurang untuk pembayaran (A-10)                                     |
| Langganan habis | Banner dan tombol yang ditolak disembunyikan                    | Baik di detail order. Beranda ikut menyembunyikan "Order baru", tetapi daftar Order tidak |

## 7. Yang sudah baik dan harus dipertahankan

- Tidak ada luberan di 81 tangkapan layar yang diperiksa.
- Harga selalu dihitung ulang di server, dan perubahan bersamaan tidak saling menimpa.
- Label tombol memakai kata kerja, dan isi pesan mudah dipahami.
- Pilihan massal hanya menawarkan status yang sah.
- Status cucian memakai ikon, teks, dan warna sekaligus.
- Grafik bisa dibaca dengan keyboard dan punya tabel angka.
- Kolom total di Order baru selalu terlihat.
