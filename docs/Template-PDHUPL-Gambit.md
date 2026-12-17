# Deskripsi dan Hasil Uji Perangkat Lunak

## PDHUPL  •  Gambit – Habit Daily Quest

Tugas Besar PPPL

[Logo perguruan tinggi]

Kelompok [XX]   /   Kelas [kelas]

| Nama anggota | NIM | Tanggung jawab |
|---|---|---|
| [Ketua] | [NIM] | [Modul] |
| [Anggota] | [NIM] | [Modul] |
| [Anggota] | [NIM] | [Modul] |

Dosen pengampu [nama dan gelar]

[Program studi] • [Fakultas]

[Universitas] • [Tahun akademik]

Draf 0.1   /   [Tanggal revisi]

# Kendali dokumen

## Riwayat revisi

| Versi | Tanggal | Penyusun | Perubahan |
|---|---|---|---|
| 0.1 | [Tanggal] | [Nama] | Rancangan kasus dan bukti k6 yang tersedia |
| [Versi] | [Tanggal] | [Nama] | [Perubahan dan peninjau] |

## Daftar isi

[Di Word, sisipkan daftar isi otomatis melalui References → Table of Contents. Perbarui nomor halaman setelah seluruh bukti dimasukkan.]

## Petunjuk pengisian

[Hapus petunjuk ini sebelum dikumpulkan. Ganti isian dalam kurung siku. Tambahkan baris bila kelompok mempunyai lebih banyak kasus. Sesuaikan ID dengan SRS versi final.]

[Gunakan satu lembar pelaksanaan per kasus dan per lingkungan. Catat perilaku yang diamati, termasuk saat berbeda dari harapan. Simpan bukti awal apabila kasus diuji ulang.]

[Hasil k6 pada Bab IV berasal dari arsip eksekusi 16 Desember 2026. Jangan mengubah status kasus lain menjadi lulus hanya karena endpoint yang berhubungan pernah diuji.]

[Ekspor dokumen final sebagai Laporan PDHUPL_KelompokXX.pdf.]

# BAB I • Pendahuluan

## 1.1 Tujuan

Dokumen ini mencatat cara kelompok menguji Gambit, hasil yang diharapkan untuk setiap masukan, hasil aktual, dan bukti yang mendasari status pengujian. ID kebutuhan mengacu pada SRS Gambit.

## 1.2 Ruang lingkup

Pengujian meliputi akun, habit, hadiah, aktivitas, profil, peringkat, koleksi, toko, banner dan pembatasan akses. Uji HTTP mencakup empat rute yang dijelaskan dalam Bab IV.

## 1.3 Acuan

| Dokumen atau artefak | Kegunaan |
|---|---|
| SRS Gambit [versi] | Kebutuhan FR-01 hingga FR-21, NFR-01 hingga NFR-04, aturan bisnis dan use case. |
| Laporan PPPL [versi] | Dasar pemilihan metode dan analisis hasil. |
| Kode aplikasi [commit] | Versi sumber yang digunakan untuk pengujian. |
| Arsip automation-tests | Skrip dan ringkasan hasil k6. Daftar bukti terdapat pada bagian 5.3. |

## 1.4 Status kasus uji

| Kode | Makna | Kapan digunakan |
|---|---|---|
| BU | Belum diuji | Hasil aktual belum tercatat dalam dokumen ini. |
| L | Lulus | Seluruh hasil sesuai harapan dan ada bukti. |
| G | Gagal | Sedikitnya satu hasil tidak sesuai harapan. Catat ID temuan. |
| T | Terblokir | Ada prasyarat yang tidak terpenuhi. Catat penyebab dan rencana tindak lanjut. |

# BAB II • Persiapan pengujian

## 2.1 Identitas pelaksanaan

| Komponen | Isian |
|---|---|
| Pelaksana dan peninjau | [Nama, NIM dan peran] |
| Waktu dan lokasi | [Tanggal, jam mulai dan selesai, zona waktu] |
| Versi aplikasi | [Commit atau ID deployment, versi SRS] |
| Komputer penguji | [Sistem operasi, prosesor, RAM dan jaringan] |
| Perangkat lunak | [Peramban, Node.js, versi basis data dan alat uji] |
| Data awal | [Akun uji, hak akses, jumlah habit, saldo dan kondisi awal] |

## 2.2 Lingkungan dan batasan

| ID | Lingkungan | Cakupan |
|---|---|---|
| ENV-01 | Fungsional [lokasi] | [Siapkan akun pemain A, pemain B dan admin khusus pengujian serta data yang bisa dipulihkan.] |
| ENV-02 | Lokal, 127.0.0.1 | Express, PGlite sementara dengan skema proyek tanpa data pemain atau banner. Cookie tamu disimulasikan kosong. Halaman awal berupa HTML statis. |
| ENV-03 | Deployment Vercel | Arsip pemeriksaan publik dan akses tamu pada habit-daily-quest-phi.vercel.app. Konfigurasi basis data produksi belum diverifikasi. |

## 2.3 Prosedur umum

1. Pilih kasus dan catat kondisi awal pada lembar pelaksanaan. Gunakan data uji yang dapat dipulihkan untuk operasi yang mengubah data.

2. Lakukan langkah sesuai urutan. Bandingkan hasil langsung dan kondisi setelah halaman dimuat ulang bila relevan.

3. Simpan bukti dengan ID kasus. Samarkan kata sandi, token, cookie, alamat email dan data pribadi.

4. Beri status, catat temuan, lalu kembalikan kondisi awal. Untuk uji ulang, simpan versi aplikasi dan bukti baru secara terpisah.

# BAB III • Daftar kasus uji

## 3.1 Habit dan aktivitas

| ID | Acuan | Data dan langkah | Hasil yang diharapkan | Status |
|---|---|---|---|---|
| TC-01 | UC-01 / FR-01 | Selesaikan habit pertama hari ini. Mulai dari 0 EXP dan catat saldo gems. | Habit selesai. Aktivitas bertambah satu, EXP bertambah 50 dan gems bertambah 30. | BU |
| TC-02 | UC-01 / FR-01 | Ulangi penyelesaian habit TC-01 pada hari yang sama. | HTTP 400. Aktivitas, EXP dan gems tetap. | BU |
| TC-03 | UC-04 / FR-03 | Buat habit bernama “Baca 10 menit”. Muat ulang daftar. | Habit baru tampil satu kali pada urutan akhir. | BU |
| TC-04 | UC-04 / FR-03 | Kirim tiga spasi sebagai nama habit. | Masukan ditolak. Jumlah habit tetap. | BU |
| TC-05 | UC-04 / FR-04 | Ubah urutan A, B menjadi B, A lalu muat ulang. | Urutan B, A tersimpan untuk pemiliknya. | BU |
| TC-06 | UC-04 / FR-05 | Hapus habit milik sendiri lalu muat ulang. | Habit tersebut hilang dan habit lain tetap ada. | BU |
| TC-07 | UC-04 / FR-05 | Sebagai pemain A, coba hapus habit pemain B di data uji. | Permintaan ditolak. Habit B tetap ada. | BU |
| TC-08 | UC-01 / FR-06 | Selesaikan habit. Pada hari berikutnya buka dashboard. | Habit yang sama tersedia untuk diselesaikan kembali. | BU |
| TC-09 | UC-05 / FR-07 | Siapkan tiga penyelesaian pada tanggal yang sama. Buka aktivitas. | Tanggal tersebut menunjukkan tingkat aktivitas 2 sesuai BR-05. | BU |

[Catat hasil aktual, status dan bukti pada lembar 3.4. Gunakan satu baris baru jika masukan perlu dinilai terpisah.]

# BAB III • Daftar kasus uji

## 3.2 Akun, profil dan peringkat

| ID | Acuan | Data dan langkah | Hasil yang diharapkan | Status |
|---|---|---|---|---|
| TC-10 | UC-02 / FR-02 | Periksa nama “ab”, “abc” yang tersedia, lalu nama yang telah dipakai. | Nama pertama tidak valid, kedua tersedia dan terakhir tidak tersedia. | BU |
| TC-11 | UC-02 / FR-08 | Daftarkan email unik, nama valid dan kata sandi uji 8 karakter. | Satu akun dibuat dan dapat digunakan untuk masuk. | BU |
| TC-12 | UC-02 / FR-08 | Coba daftar dengan kata sandi 7 karakter. | Registrasi ditolak dan akun tidak dibuat. | BU |
| TC-13 | UC-03 / FR-09 | Masuk dengan email akun aktif dan kata sandi yang sesuai. | Sesi terbentuk dan dashboard dapat diakses. | BU |
| TC-14 | UC-03 / FR-09 | Dari sesi kosong, masuk dengan kata sandi salah. | Akses ditolak dan sesi baru tidak terbentuk. | BU |
| TC-15 | UC-03 / FR-10 | Perbarui sesi, logout, lalu coba perbarui sesi yang sudah diakhiri. | Token berganti pada pembaruan pertama. Sesi setelah logout tidak dapat diperbarui. | BU |
| TC-16 | UC-03 / FR-11 | Gunakan token pemulihan uji yang sah, lalu gunakan kembali token itu. | Perubahan pertama berhasil. Penggunaan kedua ditolak. | BU |
| TC-17 | UC-05 / FR-12 | Masuk sebagai A. Bandingkan isi dashboard dengan data awal A. | Level, saldo dan habit cocok dengan akun A. | BU |
| TC-18 | UC-06 / FR-13 | Bandingkan pemain dengan level sama dan EXP 70 serta 20. | Pada peringkat level, pemain dengan EXP 70 tampil lebih dahulu. | BU |
| TC-19 | UC-05 / FR-14, NFR-03 | Buka profil publik B dan periksa isi respons. | Profil B tampil tanpa hash kata sandi dan token sesi. | BU |

[Catat hasil aktual, status dan bukti pada lembar 3.4. Gunakan satu baris baru jika masukan perlu dinilai terpisah.]

# BAB III • Daftar kasus uji

## 3.3 Gacha, toko dan administrasi

| ID | Acuan | Data dan langkah | Hasil yang diharapkan | Status |
|---|---|---|---|---|
| TC-20 | UC-07 / FR-15 | Siapkan banner aktif di lingkungan uji. Buka status banner. | Nama sesuai data awal dan sisa waktu positif. | BU |
| TC-21 | UC-07 / FR-16 | Lakukan satu undian standar dengan saldo 50 gems. | Satu item diperoleh, saldo menjadi 0 dan riwayat bertambah satu. | BU |
| TC-22 | UC-07 / FR-16 | Coba undian dengan 49 gems. | Undian ditolak. Saldo dan riwayat tetap. | BU |
| TC-23 | UC-07 / FR-17 | Atur hasil undian uji menjadi item R yang sudah dimiliki. | Koleksi tetap unik. Shards bertambah 5. | BU |
| TC-24 | UC-08 / FR-18 | Pasang kosmetik yang dimiliki lalu lepaskan. | Tampilan berubah dan kepemilikan tetap tercatat setelah dilepas. | BU |
| TC-25 | UC-08 / FR-19 | Tukar item toko yang belum dimiliki dengan saldo cukup. | Item masuk koleksi dan saldo berkurang sesuai harga. | BU |
| TC-26 | UC-08 / FR-20 | Beli tiket dengan saldo 60 shards. | Harga 60 shards dipotong dan satu undian standar diproses. Catat kompensasi duplikat terpisah. | BU |
| TC-27 | UC-08 / FR-20 | Beli satu pelindung dengan saldo 120 shards. | Saldo menjadi nol dan jumlah pelindung bertambah satu. | BU |
| TC-28 | UC-09 / FR-21 | Sebagai admin, buat banner dengan nama, ID item, tanggal sah dan durasi 2 hari. | Banner baru tercatat dalam daftar admin. | BU |
| TC-29 | UC-09 / FR-21 | Sebagai pemain biasa, coba buat banner di lingkungan uji. | HTTP 403 dan daftar banner tetap. | BU |
| TC-30 | UC-07 / NFR-04 | Pada basis data uji, simulasikan kegagalan transaksi undian sebelum commit. | Saldo, inventaris dan riwayat kembali ke kondisi awal. | BU |

[Catat hasil aktual, status dan bukti pada lembar 3.4. Gunakan satu baris baru jika masukan perlu dinilai terpisah.]

# BAB III • Lembar pelaksanaan

## 3.4 Formulir per kasus uji

[Salin tabel ini untuk setiap kasus. Contoh TC-02 memperlihatkan cara membuktikan bahwa hadiah tidak diberikan dua kali.]

| Kolom | Contoh pengisian TC-02 |
|---|---|
| Acuan | FR-01 • UC-01 • BR-03 • ENV-01 |
| Tujuan | Memeriksa penolakan penyelesaian habit yang sama untuk kedua kalinya dalam satu hari. |
| Pelaksana dan waktu | [Nama, tanggal dan jam WIB] |
| Prasyarat | TC-01 berhasil. Sesi masih aktif. Tanggal sistem belum berganti. |
| Data awal | ID habit [ID]. Level [nilai], EXP [nilai], gems [nilai], aktivitas hari ini [nilai]. |
| Langkah | 1. Simpan kondisi awal. 2. Ulangi POST /api/habits/:id/complete untuk habit yang sama. 3. Periksa respons, dashboard dan riwayat aktivitas. |
| Harapan | HTTP 400 dan pesan bahwa habit sudah selesai. Status habit tetap selesai. Tidak ada perubahan hadiah maupun aktivitas. |
| Hasil aktual | [Kode HTTP, pesan, status habit dan nilai sesudah permintaan] |
| Status dan bukti | BU • [ID bukti dan halaman lampiran] |
| Pemulihan | [Hapus data uji atau pulihkan kondisi yang diperlukan kasus berikutnya.] |
| Temuan dan uji ulang | [ID temuan, versi perbaikan, tanggal, status dan bukti uji ulang] |

## 3.5 Pengujian berbasis metode PPPL

[Gunakan formulir yang sama untuk setiap data batas, aturan keputusan, jalur independen, unit test dan metode butir 6. Hubungkan ke nomor tabel atau gambar dalam laporan PPPL.]

| ID metode | Objek dan data | Harapan | Aktual / bukti | Status |
|---|---|---|---|---|
| BP-01 | parseId("1.5") | null | [Isi] | BU |
| [ID] | [Fungsi, jalur, data] | [Isi] | [Isi] | BU |

# BAB IV • Hasil pengujian otomatis

## 4.1 Skenario HTTP dengan Grafana k6

Keempat skenario berikut dijalankan pada ENV-02 dan ENV-03. Setiap permintaan memeriksa status HTTP dan isi respons. Semua rute digunakan tanpa sesi pengguna.

| ID | GET | Kriteria penerimaan |
|---|---|---|
| K6-01 | / | HTTP 200. HTML memuat teks Gambit dan elemen root. |
| K6-02 | /api/health/db | HTTP 200. Status connected setelah pemeriksaan basis data. |
| K6-03 | /api/banner/limited-status | HTTP 200. Isi sesuai status banner. Pada data lokal kosong, banner aktif harus nihil. |
| K6-04 | /api/dashboard | HTTP 401 dan pesan sesi tidak ditemukan. Penolakan tamu merupakan hasil yang diharapkan. |

NFR-01 dan NFR-02 mengacu pada pengukuran beban ringan. K6-03 juga mencakup FR-15 dan K6-04 memeriksa akses tamu pada FR-12. Kriteria skrip adalah sampel lengkap, seluruh pemeriksaan fungsi berhasil, galat HTTP di bawah 1% dan p95 setiap rute di bawah 1.000 ms.

## 4.2 Arsip Vercel • ENV-03

Eksekusi berakhir 16 Desember 2026 pukul 21.11.40 WIB. Tiap pengguna virtual (VU) menjalankan lima putaran dengan jeda satu detik setelah setiap permintaan. Bukti E-01.

| Kasus | VU | Sampel | Rerata (ms) | p95 (ms) | Status |
|---|---|---|---|---|---|
| K6-01 | 1 | 5 | 39,24 | 52,71 | Lulus |
| K6-02 | 1 | 5 | 242,87 | 802,80 | Lulus |
| K6-03 | 1 | 5 | 63,17 | 70,24 | Lulus |
| K6-04 | 1 | 5 | 68,90 | 106,01 | Lulus |
| K6-01 | 3 | 15 | 36,84 | 56,32 | Lulus |
| K6-02 | 3 | 15 | 75,56 | 150,75 | Lulus |
| K6-03 | 3 | 15 | 77,24 | 128,95 | Lulus |
| K6-04 | 3 | 15 | 53,89 | 97,13 | Lulus |

Seluruh 80 pemeriksaan lulus pada delapan kombinasi rute dan beban. Hasil ini tidak mengukur alur pengguna yang sudah login.

# BAB IV • Hasil pengujian lokal

## 4.3 Tujuh tahap di localhost • ENV-02

Pengujian dimulai 16 Desember 2026 pukul 22.15.15 WIB. Setiap VU menjalankan lima putaran berisi empat permintaan dengan jeda satu detik setelah setiap permintaan. Satu permintaan kendali per tahap dikeluarkan dari jumlah permintaan aplikasi. Bukti E-02 dan E-03.

| VU | Permintaan | Gagal | Galat HTTP | Rerata (ms) | Status |
|---|---|---|---|---|---|
| 1 | 20 | 0 | 0 | 1,58 | Lulus |
| 10 | 200 | 0 | 0 | 1,11 | Lulus |
| 50 | 1.000 | 0 | 0 | 0,87 | Lulus |
| 100 | 2.000 | 0 | 0 | 0,87 | Lulus |
| 200 | 4.000 | 0 | 0 | 0,78 | Lulus |
| 400 | 8.000 | 0 | 0 | 0,53 | Lulus |
| 800 | 16.000 | 0 | 0 | 0,62 | Lulus |

## 4.4 Waktu respons p95 per rute dalam milidetik

| VU | K6-01 | K6-02 | K6-03 | K6-04 |
|---|---|---|---|---|
| 1 | 1,34 | 3,82 | 4,19 | 1,55 |
| 10 | 1,43 | 1,69 | 2,05 | 1,18 |
| 50 | 0,89 | 1,50 | 1,79 | 1,01 |
| 100 | 1,06 | 1,64 | 2,13 | 1,13 |
| 200 | 0,91 | 1,73 | 2,67 | 1,09 |
| 400 | 0,68 | 1,42 | 2,16 | 0,55 |
| 800 | 0,65 | 2,28 | 2,72 | 0,56 |

Sebanyak 31.220 pemeriksaan lulus. Nilai p95 tertinggi sebesar 4,19 ms terjadi pada pemeriksaan banner dengan 1 VU. Angka 800 VU mencakup pengguna yang sedang menunggu jeda.

Server dan k6 berjalan di komputer yang sama. Pengujian menggunakan data kosong dan sesi tamu. Hasil lokal tidak menunjukkan kapasitas Vercel, performa transaksi akun atau batas maksimum sistem.

# BAB V • Rekapitulasi dan tindak lanjut

## 5.1 Rekap berdasarkan satuan pengukuran

| Kelompok | Satuan | Lulus | Gagal | T | BU |
|---|---|---|---|---|---|
| TC-01 sampai TC-30 | Kasus fungsional dan integritas | 0 | 0 | 0 | 30 |
| K6 lokal | Kombinasi rute dan beban | 28 | 0 | 0 | 0 |
| K6 Vercel | Kombinasi rute dan beban | 8 | 0 | 0 | 0 |

Status BU menunjukkan bahwa bukti belum dimasukkan di sini. Rekap TC hanya menghitung daftar 3.1–3.3. Empat skenario k6 yang diulang pada beberapa tingkat beban dihitung terpisah. Contoh formulir dan contoh metode tidak dihitung lagi.

[Perbarui setelah pelaksanaan. Persentase lulus per kelompok = jumlah lulus dibagi jumlah kasus yang telah lulus atau gagal, dikalikan 100%. Jika belum ada eksekusi, tulis “belum tersedia”.]

## 5.2 Daftar temuan dan pengujian ulang

| ID temuan | Kasus | Gejala dan dampak | Tindak lanjut | Uji ulang |
|---|---|---|---|---|
| [BUG-01] | [ID] | [Hasil aktual dan dampak] | [Prioritas, PIC, versi] | [Tanggal, status, bukti] |

## 5.3 Indeks bukti dan lampiran

| ID | Lokasi relatif terhadap automation-tests | Isi |
|---|---|---|
| E-01 | hasil-live.json dan hasil-live.md | Arsip k6 Vercel 1 dan 3 VU. |
| E-02 | hasil-lokal/hasil-lokal.json dan hasil-lokal/hasil-lokal.md | Ringkasan tujuh tahap lokal. |
| E-03 | hasil-lokal/p95-lokal.svg | Grafik p95 lokal. |
| [E-04] | [Nama berkas atau halaman] | [Tangkapan layar dan ID kasus] |

## 5.4 Kesimpulan dan persetujuan

[Nyatakan cakupan yang benar-benar diuji, kasus yang masih terbuka dan rekomendasi. Sertakan nama pelaksana, peninjau serta tanggal persetujuan.]

# Lampiran • Bukti pelaksanaan

## A. Bukti pengujian fungsional

[Salin halaman ini sesuai kebutuhan. Tempel bukti sebelum dan sesudah pengujian. Beri keterangan ID kasus, akun uji anonim, waktu dan versi aplikasi.]

## B. Bukti pengujian otomatis

[Sisipkan grafik E-03 serta cuplikan hasil E-01 dan E-02. Beri label lingkungan dan satuan pada setiap gambar. Pastikan angka terbaca setelah ekspor ke PDF.]
