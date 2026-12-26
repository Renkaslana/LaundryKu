# Audit panel admin

Tanggal: 26 Desember 2026. Lingkup: semua layar `/admin`. **A-01 sampai A-16 sudah dikerjakan** pada hari yang sama; lihat bagian Hasil. Uraian temuan di bawah adalah keadaan sebelum perbaikan.

## Kesimpulan

Fungsi P0 di PRD F12 sudah lengkap dan aksesnya aman. Yang kurang adalah **pengaman salah tekan** dan **bantuan mengambil keputusan**: beberapa aksi yang menyangkut uang tersimpan tanpa menunjukkan akibatnya. Tampilannya sudah memakai tema baru, tetapi kerangkanya (pita gelap, lebar 1024 px, daftar buatan sendiri) belum mengikuti layar pemilik dan kasir.

## Fungsi panel admin

Untuk pengelola LaundryKu, bukan untuk laundry.

| Layar       | Gunanya                                                                                      |
| ----------- | -------------------------------------------------------------------------------------------- |
| Ringkasan   | Pendapatan langganan, jumlah laundry berlangganan, masa coba, habis, dan yang akan berakhir  |
| Bukti bayar | Menerima atau menolak bukti transfer langganan. Jika diterima, masa aktif langsung bertambah |
| Laundry     | Mencari laundry, melihat datanya, menambah masa aktif, menonaktifkan                         |
| Paket       | Harga, batas kasir, dan fitur Basic dan Pro. Harganya dipakai halaman depan                  |

Admin tidak melihat isi order atau pelanggan laundry, hanya jumlah order bulan ini.

## Cara memeriksa

- Lima layar dan dialognya dibuka di lebar 360, 768, dan 1440 px di salinan database, dengan pemeriksaan otomatis untuk isi meluber, kontras, ukuran tombol, dan galat.
- Dijalankan sampai tersimpan: terima bukti, tambah masa aktif, nonaktifkan dan aktifkan lagi, ubah harga paket. Tolak bukti hanya dibuka.
- Lima alamat admin dan berkas bukti bayar dibuka sebagai kasir dan pemilik.

**Batas:** hanya di Chrome dan hanya dengan 3 sampai 4 laundry. Daftar panjang belum dicoba, dan belum dengan admin sungguhan.

## Yang sudah baik

- **Akses:** kasir dan pemilik selalu dialihkan ke `/app`, dan bukti bayar laundry lain tidak bisa dibuka.
- **Aman dari klik ganda:** bukti yang sama tidak bisa diterima dua kali.
- **Rapi:** tidak ada isi meluber, kontras rendah, atau galat di ketiga ukuran.
- **Bahasa:** dialog menjelaskan akibat menonaktifkan laundry.

## Temuan

| No   | Tingkat | Temuan                                                                                                                                                                                                            | Saran                                                                                                                    |
| ---- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| A-01 | Tinggi  | **Harga paket berubah tanpa konfirmasi.** Pro diubah dari Rp100.000 menjadi Rp10.000, langsung tersimpan dan langsung tampil di halaman depan. Isiannya juga tanpa titik ribuan, dan perubahannya tidak tercatat. | Konfirmasi "Rp100.000 menjadi Rp10.000", pakai `MoneyInput`. Pencatatan perlu perubahan database, putuskan terpisah      |
| A-02 | Tinggi  | **"Tambah masa aktif" bisa mengubah masa coba menjadi langganan tanpa sengaja.** Pilihan bawaannya selalu "Langganan". Laundry masa coba yang ditambah tanpa mengubah apa pun menjadi "Aktif" tanpa membayar.     | Ikuti keadaan laundry saat ini, dan tampilkan hasilnya sebelum disimpan: "Masa coba, 31 Des menjadi 30 Jan"              |
| A-03 | Tinggi  | **Menerima bukti tanpa pembanding.** Dialog "Terima" tidak menampilkan gambar bukti, tanggal berakhir baru, atau keadaan langganan sekarang.                                                                      | Tampilkan bukti dan "Aktif sampai …" di dialog, dengan perhitungan `renewedEnd()` yang sama                              |
| A-04 | Tinggi  | **Pendaftar yang belum verifikasi email dihitung sebagai "Masa coba"** dan tampil sama dengan laundry sungguhan. Angka masa coba jadi lebih besar dari sebenarnya.                                                | Tandai "Belum verifikasi" dan keluarkan dari hitungan                                                                    |
| A-05 | Sedang  | **Menonaktifkan laundry tidak meminta alasan dan tidak memberi tahu pemiliknya.** Riwayat hanya berisi waktu dan nama admin.                                                                                      | Wajibkan alasan, catat di riwayat, dan kirim email ke pemilik                                                            |
| A-06 | Sedang  | **Telepon dan email tidak bisa ditekan.** Laundry yang akan berakhir tampil di Ringkasan, tetapi menghubunginya harus menyalin nomor dari halaman lain.                                                           | Tombol WhatsApp di detail dan di daftar "Berakhir dalam 7 hari"                                                          |
| A-07 | Sedang  | **Kerangkanya beda sendiri.** Pita gelap dan lebar 1024 px, sedangkan layar pemilik memakai menu samping, bilah atas HP, dan 1280 px. Di HP menu "Paket" terpotong.                                               | Pakai `SideNav`, `BottomNav`, dan `PageHeader` yang sama dengan 4 menu admin. Beri penanda "Admin" supaya tidak tertukar |
| A-08 | Sedang  | **Daftar laundry sulit dibandingkan.** Bukan tabel di laptop, tidak bisa diurutkan, status harus dipilih lalu tekan Cari, dan jumlah per status tidak terlihat.                                                   | `DataList` dan `TabNav`: Semua, Perlu perhatian, Masa coba, Aktif, Habis, Nonaktif                                       |
| A-09 | Sedang  | **Detail laundry tidak menjawab "kenapa bermasalah".** Tidak ada keadaan WhatsApp, order terakhir, atau bukti yang sedang menunggu. Tidak ada tombol kembali.                                                     | Baris "Keadaan": WhatsApp, order terakhir, pemilik terakhir masuk, bukti menunggu. Tambahkan `back`                      |
| A-10 | Rendah  | **Istilah Ringkasan membingungkan.** "MRR" dan "1 (50%)" tanpa penjelasan. Laundry yang buktinya masih menunggu tetap dihitung "Berhenti".                                                                        | "Pendapatan langganan per bulan", "1 dari 2 pelanggan", dan hubungkan tiap angka ke daftarnya                            |
| A-11 | Rendah  | Pemberitahuan menutupi menu admin di laptop. Alamat laundry yang salah membuka halaman 404 hitam berbahasa Inggris. Judul tab semua laundry sama. Nama laundry di Bukti bayar hanya setinggi 21 px.               | Geser pemberitahuan, tambahkan `not-found` dan `loading` admin, pakai nama laundry sebagai judul, perbesar bidang tekan  |

## Arah desain

Pemilik dan kasir bekerja cepat berulang kali. Admin bekerja **jarang tetapi berisiko**: beberapa kali sehari, dan satu salah tekan menyangkut uang orang. Jadi tujuannya bukan paling cepat, melainkan **paling jelas akibatnya**.

1. **Satu tampilan dengan aplikasi utama.** Kerangka dan komponen sama, supaya cukup dirawat sekali.
2. **Ringkasan menjawab "apa yang harus saya kerjakan?"** Urutannya: bukti menunggu, akan berakhir, WhatsApp terputus, baru angka.
3. **Setiap aksi menunjukkan "dari … menjadi …"** sebelum disimpan.
4. **Laptop dulu, HP tetap lancar** untuk satu tugas utama: memeriksa bukti bayar.

## Urutan pengerjaan

| Tahap | Isi                                                          | Temuan           |
| ----- | ------------------------------------------------------------ | ---------------- |
| A1    | Pengaman aksi: paket, masa aktif, bukti, nonaktif            | A-01, 02, 03, 05 |
| A2    | Kerangka yang sama dengan layar pemilik dan kasir            | A-07, 11         |
| A3    | Ringkasan dan daftar laundry, termasuk yang belum verifikasi | A-04, 06, 08, 10 |
| A4    | Detail laundry                                               | A-09             |

Tidak perlu perubahan database, kecuali pencatatan perubahan harga di A-01. A-05 mengubah aksi simpan (alasan menjadi wajib).

**Fitur baru, tidak termasuk:** masuk sebagai pemilik untuk bantuan teknis (F12, P1), catatan internal per laundry, dan ekspor daftar laundry.

## Temuan tambahan: administrasi dan keamanan

| No   | Temuan                                                                           | Keadaan                                                      |
| ---- | -------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| A-12 | Akun admin hanya dijaga password                                                 | Selesai: verifikasi dua langkah dan kode cadangan            |
| A-13 | Perubahan paket tidak tercatat                                                   | Selesai: tabel `plan_logs`, tampil di halaman Paket          |
| A-14 | Semua paket bisa ditutup, sehingga tidak ada yang bisa memperpanjang             | Selesai: paket terakhir ditolak, juga jika ditutup bersamaan |
| A-15 | Email pemberitahuan bisa terkirim ke alamat yang belum diverifikasi              | Selesai                                                      |
| A-16 | Tidak ada angka uang langganan yang benar-benar diterima bulan ini               | Selesai: "Uang masuk bulan ini" di Ringkasan                 |
| A-17 | Belum ada cadangan database, pengirim email sungguhan, dan naskah syarat/privasi | Wajib sebelum dibuka untuk umum                              |
| A-18 | Belum ada penghapusan data laundry yang berhenti (PRD §18 menyarankan 90 hari)   | Perlu keputusan pemilik                                      |

## Hasil

- Keempat tahap A1 sampai A4 selesai. Database bertambah `plan_logs`, `two_factors`, dan `users.two_factor_enabled`; tidak ada kolom lama yang berubah.
- Diperiksa di 360, 768, dan 1440 px dengan 29 laundry, termasuk nama yang sangat panjang: tidak ada isi meluber, kontras rendah, atau galat.
- Dijalankan sampai tersimpan: ubah harga, tambah masa aktif, nonaktifkan, terima bukti, dan pasang, pakai, lalu matikan verifikasi dua langkah.
- Batas: hanya di Chrome, dan belum dengan admin sungguhan.
