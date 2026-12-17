# PPPL nomor 8 | Gambit di Azure

Target tetap https://gambit-web-171225.azurewebsites.net. Jalankan perintah dari automation-tests dengan Node.js dan k6. Backend App Service memilih PostgreSQL melalui DATABASE_URL. Mesin penguji tidak membutuhkan password database, backend lokal, ataupun login Azure.

## Paket gabungan untuk nomor 8

Jalankan `npm run test:azure:all` dari folder automation-tests. Dua akun khusus testing harus terdaftar di .env.accounts.local. Akun A perlu setidaknya 50 gems saat gacha. Tidak perlu menyiapkan EXP 60, pity 19, atau menjalankan SQL. Quest, reward, transaksi dan riwayat mengubah data akun.

1. Jalankan 12 kasus API, termasuk TC-19A dan TC-25A. Bila kasus terlewat, laporan menandainya dan proses mengembalikan kode 1. Jika terjadi kegagalan fungsi, beban tidak dimulai.
2. Ukur performa awal tujuh fitur pada 1 VU selama lima putaran, tanpa batas RPS tetap.
3. Jalankan tujuh tahap beban sesuai tabel. Satu putaran per VU, tujuh GET fitur per putaran. Batas laju naik bertahap. Evaluasi penurunan performa memakai p95, throughput aktual dan galat pada tahap tinggi.
4. Setelah beban selesai atau terhenti karena respons gagal, jalankan pemulihan 1 VU selama lima putaran tanpa batas RPS tetap. Bandingkan dengan pengukuran awal. Ini hanya memeriksa kondisi setelah beban, bukan lama waktu pemulihan.

| VU | Batas permintaan HTTP/detik | GET fitur | Batas durasi skenario |
|---:|---:|---:|---:|
| 1 | 1 | 7 | 6 menit |
| 10 | 2 | 70 | 6 menit |
| 50 | 4 | 350 | 6 menit |
| 100 | 6 | 700 | 6 menit |
| 200 | 8 | 1.400 | 6 menit |
| 400 | 9 | 2.800 | 6 menit |
| 800 | 10 | 5.600 | 12 menit |

Tidak ada sleep atau threshold performa. Timeout fungsi 10 detik, timeout permintaan baca mengikuti bawaan k6. Total 10.927 GET tahap beban dan 70 GET untuk kondisi awal dan pemulihan, di luar login, logout, pemeriksaan DB dan uji fungsi. Anggarkan setidaknya 22 menit untuk alur lengkap. Laju aktual bergantung pada respons layanan.

Batas laju pada azure-load.json adalah pilihan awal untuk eksperimen. Angka ini belum dikalibrasi dari trafik pengguna. Satu sesi bersama dan antrean k6 membatasi interpretasi hasil. Tahap 800 VU tidak membuktikan 800 pengguna unik aktif serentak. Periksa grafik Azure bersama pemilik deployment sesuai waktu UTC setiap tahap di hasil.json. Catat metrik CPU, memori, HTTP 5xx, koneksi dan durasi kueri database sebelum menyimpulkan penyebab perlambatan.

Hasil ada di `hasil-deployment/azure-all-<waktu UTC>/laporan.md` dan `hasil.json`. Rincian kasus fungsi ada di subfolder `fungsi`. Perintah terpisah di bawah ini bersifat opsional. Jangan menjalankan ulang transaksi pada akun yang sudah berubah jika membutuhkan prasyarat awal yang sama.

## Performa transaksi tanpa persiapan SQL

Pilih satu perintah. Gunakan `npm run test:azure:12` untuk fungsi dan transaksi saja atau `npm run test:azure:all` untuk paket lengkap. Menjalankan keduanya akan mengulangi transaksi. Laporan menampilkan bagian **Performa transaksi akun A** dan data JSON menyimpan `timings` pada hasil fungsi.

Setiap transaksi menggunakan satu permintaan yang sudah ada di pengujian. Skrip mencatat login valid, tambah quest, penyelesaian quest, penghapusan pertama, gacha standar dan logout. Percobaan password salah, validasi negatif, penghapusan ulang dan GET verifikasi tidak menambah waktu transaksi. Status validasi mengikuti kasus terkait. Logout diperiksa lewat respons dan penghapusan cookie.

Durasi adalah waktu HTTP k6 untuk mengirim, menunggu dan menerima respons. Waktu tunggu merupakan bagian dari durasi. Setiap transaksi hanya memiliki satu sampel per eksekusi, sehingga tidak dilaporkan sebagai p95 atau rata-rata jangka panjang. Tidak ada pengulangan transaksi saat tahap beban, selain login dan logout pendukung setiap tahap.

Gunakan akun testing khusus. Akun A menerima reward, membayar 50 gems untuk satu pull jika saldo cukup, dan menyimpan progres, inventori serta riwayat. Untuk quest pertama dengan reward 30 gems, saldo bersih berkurang 20 gems. Quest yang dibuat dihapus saat alur selesai. Jika koneksi gagal, periksa riwayat dan saldo sebelum mengulang karena transaksi mungkin telah diproses.

## Urutan pengujian terpisah

1. Jalankan `npm run check:azure:db`. Respons connected berarti SELECT 1 berhasil. Untuk menyatakan Azure PostgreSQL di laporan, konfirmasi host melalui pemilik deployment. Jangan salin connection string ke laporan.
2. Opsional, `npm run test:azure:smoke` memeriksa halaman utama, DB, banner dan penolakan dashboard tamu.
3. Jalankan `npm run test:azure:12` untuk skenario normal dengan dua akun testing. Perintah ini mengubah data akun A. Pemeriksaan `check:azure:accounts` dan persiapan SQL khusus untuk paket 16 kasus.
4. Untuk tujuh fitur tanpa batas RPS tetap gunakan `npm run test:azure:concurrent`. Jalankan `npm run test:azure:7` untuk tujuh tahap baca. Untuk satu tahap gunakan misalnya `npm run test:azure:7 -- --vu=10`. File jalankan-k6.cmd memeriksa DB lalu menjalankan tujuh tahap dengan akun yang tersedia.

## Akun pengujian

Buat .env.accounts.local di folder ini. File diabaikan Git. Ganti contoh berikut dengan dua akun khusus testing yang sudah terdaftar.

```json
[
  {"username":"QApertama","password":"GANTI_PASSWORD_A"},
  {"username":"QAkedua","password":"GANTI_PASSWORD_B"}
]
```

Untuk tujuh tahap saja cukup akun pertama. Alternatif `npm run test:azure:7 -- --create-test-account` membuat satu akun permanen baru per eksekusi dan tidak menyimpan password. Akun acak ini tidak memenuhi semua prasyarat uji fungsi.

## Paket utama 12 kasus

Gunakan kedua akun di .env.accounts.local. Akun A melakukan transaksi dan akun B menjadi target pencarian profil. Pertahankan username akun B yang unik agar muncul dalam hasil pencarian. Paket ini menguji TC-06, TC-08, TC-16, TC-17, TC-18, TC-19A, TC-24, TC-25A, TC-32, TC-33, TC-34 dan TC-36 pada tingkat API.

| Variasi dari nomor 7 | Prasyarat | Hasil yang diperiksa |
|---|---|---|
| TC-19A dari TC-19 | Quest baru berhasil dibuat | Quest selesai. Reward mengikuti jumlah quest yang sudah selesai. Untuk quest pertama, EXP bertambah 50 dan gems bertambah 30. Level dan sisa EXP sesuai perhitungan. |
| TC-25A dari TC-25 | Minimal 50 gems saat pull | Satu pull standar mengurangi 50 gems. Jumlah pull bertambah satu, pity mengikuti hasil, dan pengguna mendapat item baru atau shards duplikat. |

Kenaikan level dan hard pity tidak wajib terjadi. TC-21, TC-26, TC-28 dan TC-30 tidak termasuk paket ini. Quest uji dihapus saat alur selesai. Reward, aktivitas, saldo, riwayat gacha dan inventori tetap berubah. Laporan ada di `hasil-deployment/azure-12-*/laporan.md` dan `hasil.json`.

## Persiapan dua akun khusus paket 16 kasus

Urutan akun dalam .env.accounts.local menentukan A dan B. Jalankan `npm run check:azure:accounts` memakai Node.js 22 atau lebih baru. Pemeriksaan login, membaca dashboard lalu logout. Server bisa memperbarui sesi, tanggal login atau reset harian. Terminal menampilkan UID, kondisi data dan prasyarat yang kurang tanpa mencetak password atau cookie.

Jika kedua akun masih baru dan kondisi belum cocok, kirim [prepare-azure-16.sql](prepare-azure-16.sql), nama pengguna dan UID A/B ke pemilik database testing. Jangan kirim password. Pemilik mengganti lima nilai di bagian DECLARE (nama database, dua username, dua UID) lalu menjalankan blok SQL sekali pada database testing yang dipakai App Service. Blok mengubah saldo, EXP dan pity kedua akun secara atomik. Tidak ada penghapusan data. Skrip menolak akun yang sudah memiliki progres yang bertentangan. Untuk pengulangan gunakan pasangan akun uji baru atau pulihkan data melalui pemilik server.

Jalankan kembali pemeriksaan akun sebelum uji fungsi. A seharusnya memiliki 60 EXP, 70 gems, 150 shards dan pity 19. B memiliki 30 gems dan 50 shards. Saat TC-19 berhasil, A naik level dan mencapai 100 gems. TC-30 menukar 100 shards untuk r_blue, yang kemudian digunakan pada TC-28. TC-25 menggunakan 50 gems untuk pull ke-20. Jangan bermain dengan akun tersebut selama pengujian.

## Uji fungsi tambahan dengan npm run test:azure:16

Acuan [laporan nomor 7](../docs/Laporan_UseCase_dan_TestCase.md). Satu VU menguji bagian API dari 16 kasus. Tampilan, filter React, ekspor PNG dan penyalinan UID perlu bukti browser tersendiri.

| Kasus | Perilaku dan prasyarat |
|---|---|
| TC-06, 08 | Satu password salah untuk akun pertama lalu login valid dan pemeriksaan cookie. Gunakan akun tanpa riwayat kegagalan aktif. |
| TC-16, 17, 18, 24 | Data dashboard, tambah quest unik, penolakan nama tidak valid, hapus quest baru dan ulangi penghapusan. |
| TC-19, 21, 32 | Akun pertama memiliki 60 EXP dan belum menyelesaikan quest hari ini. Periksa reward, kenaikan level, penolakan duplikat dan data aktivitas. |
| TC-25, 26 | Akun pertama perlu standard_pity 19 dan minimal 50 gems saat pull. Akun kedua harus memiliki kurang dari 50 gems. |
| TC-28, 30 | Siapkan 150 shards pada akun pertama, 50 pada akun kedua, keduanya belum punya r_blue. Kosongkan slot border akun pertama. Periksa redeem, equip, unequip dan penolakan saldo kurang. |
| TC-33, 34 | Periksa urutan level dan streak, metadata halaman, pencarian dan profil akun kedua. Gunakan username unik yang mudah dicari. |
| TC-36 | Periksa HTTP 200 dan status connected. |

Mintalah pemilik deployment menyiapkan kondisi awal dan memulihkannya sebelum pengulangan. Reward, saldo, inventori, riwayat dan aktivitas berubah permanen. Skrip hanya menghapus quest yang dibuatnya sendiri jika alur berjalan normal. Jika jaringan gagal, periksa sisa data. Kasus yang tidak bisa dijalankan dicatat terpisah. Perintah mengembalikan kode gagal bila hasil belum lengkap.

## Tujuh fitur tanpa batas RPS tetap

Jalankan `npm run test:azure:concurrent` untuk 1, 2, 3, 4, 5, 6, dan 7 VU. Gunakan `npm run test:azure:concurrent -- --vu=1` untuk satu tahap. Setiap VU menyelesaikan lima putaran GET berurutan melalui dashboard, aktivitas, peringkat level, peringkat streak, profil sendiri, katalog shop dan status banner. Ada 980 GET fitur jika seluruh tahap selesai. Satu sesi bersama per tahap. Tidak ada sleep, threshold k6, atau target RPS tetap. Satu VU menunggu respons sebelum membaca fitur berikutnya. Respons tidak sesuai menghentikan uji. Hasil berada di hasil-deployment/azure-concurrent-*/.

Bandingkan GET/detik, p95 dan galat antar tahap dalam profil yang sama. GET/detik mencakup waktu persiapan dan penutupan tahap. Jika throughput naik dan latensi stabil sampai tahap terakhir, titik jenuh belum ditemukan. Jangan menyamakan alur ini dengan uji tiga fitur sebelumnya. Permintaan yang gagal pada percobaan 400 VU perlu dikorelasikan dengan log App Service sebelum menyimpulkan penyebab.

## Tujuh tahap beban terpisah

Perintah `npm run test:azure:7` menjalankan tujuh rute baca dengan urutan VU dan batas laju sesuai tabel paket gabungan. Satu sesi akun bersama per tahap. Gunakan paket gabungan untuk menyertakan 12 kasus, pengukuran awal, analisis beban dan pemulihan otomatis. Laporan lama yang hanya menguji tiga rute dengan batas 10 RPS tetap harus dianalisis terpisah.

## Bukti

Gunakan laporan.md dan hasil.json dari folder paket yang dijalankan. Laporkan GET valid, galat, waktu respons, throughput aktual serta kondisi pengujian. Keterangan tanpa respons HTTP menunjukkan belum ada bukti respons dari backend. Jangan simpulkan database mati dari kegagalan jaringan klien.
