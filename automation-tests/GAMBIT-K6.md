# PPPL nomor 8 | Gambit di Azure

Target tetap https://gambit-web-171225.azurewebsites.net. Jalankan perintah dari automation-tests dengan Node.js dan k6. Backend App Service memilih PostgreSQL melalui DATABASE_URL. Mesin penguji tidak membutuhkan password database, backend lokal, ataupun login Azure.

## Urutan pengujian

1. Jalankan `npm run check:azure:db`. Respons connected berarti SELECT 1 berhasil. Untuk menyatakan Azure PostgreSQL di laporan, konfirmasi host melalui pemilik deployment. Jangan salin connection string ke laporan.
2. Opsional, `npm run test:azure:smoke` memeriksa halaman utama, DB, banner dan penolakan dashboard tamu.
3. Periksa akun memakai `npm run check:azure:accounts`. Setelah prasyarat terpenuhi, jalankan `npm run test:azure:16` untuk uji fungsi API. Perintah ini mengubah data uji.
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

## Persiapan dua akun

Urutan akun dalam .env.accounts.local menentukan A dan B. Jalankan `npm run check:azure:accounts` memakai Node.js 22 atau lebih baru. Pemeriksaan login, membaca dashboard lalu logout. Server bisa memperbarui sesi, tanggal login atau reset harian. Terminal menampilkan UID, kondisi data dan prasyarat yang kurang tanpa mencetak password atau cookie.

Jika kedua akun masih baru dan kondisi belum cocok, kirim [prepare-azure-16.sql](prepare-azure-16.sql), nama pengguna dan UID A/B ke pemilik database testing. Jangan kirim password. Pemilik mengganti lima nilai di bagian DECLARE (nama database, dua username, dua UID) lalu menjalankan blok SQL sekali pada database testing yang dipakai App Service. Blok mengubah saldo, EXP dan pity kedua akun secara atomik. Tidak ada penghapusan data. Skrip menolak akun yang sudah memiliki progres yang bertentangan. Untuk pengulangan gunakan pasangan akun uji baru atau pulihkan data melalui pemilik server.

Jalankan kembali pemeriksaan akun sebelum uji fungsi. A seharusnya memiliki 60 EXP, 70 gems, 150 shards dan pity 19. B memiliki 30 gems dan 50 shards. Saat TC-19 berhasil, A naik level dan mencapai 100 gems. TC-30 menukar 100 shards untuk r_blue, yang kemudian digunakan pada TC-28. TC-25 menggunakan 50 gems untuk pull ke-20. Jangan bermain dengan akun tersebut selama pengujian.

## Uji fungsi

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

## Tujuh tahap dengan batas 10 RPS

Urutan 1, 10, 50, 100, 200, 400 dan 800 VU. Setiap tahap memakai satu sesi bersama, autentikasi, pemeriksaan DB sebelum dan sesudah, logout, serta tiga GET per VU (dashboard, aktivitas, leaderboard level). Total jika lengkap 4.683 GET fitur dan 28 request pendukung. Uji fungsi tidak diulang pada tiap VU.

Tidak ada sleep atau threshold performa k6. Laju dibatasi 10 request/detik per proses. Jalankan satu proses saja. Antrean masih dapat terjadi. Timeout permintaan mengikuti [bawaan k6 sebesar 60 detik](https://grafana.com/docs/k6/latest/javascript-api/k6-http/params/). Batas skenario per tahap tetap 6 menit. Respons tidak sesuai atau tahap tidak lengkap menghentikan rangkaian. Nilai VU tidak menunjukkan jumlah akun unik atau request serentak. Pengujian ini tidak menentukan kapasitas maksimum server.

## Bukti

Gunakan hasil-deployment/azure-16-*/laporan.md dan hasil-deployment/azure-7-*/laporan.md beserta hasil.json. Laporkan GET valid, galat, waktu respons, throughput aktual serta kondisi pengujian. Keterangan tanpa respons HTTP menunjukkan belum ada bukti respons dari backend. Jangan simpulkan database mati dari kegagalan jaringan klien.
