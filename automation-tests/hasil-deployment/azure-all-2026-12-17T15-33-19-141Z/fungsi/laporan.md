# PPPL 8 | 12 kasus fungsi API Azure

2026-12-17T15:33:19.143Z | https://gambit-web-171225.azurewebsites.net

12 Lulus | 0 Gagal | 0 Belum diuji | 0 Tanpa respons HTTP

TC-19A dan TC-25A merupakan variasi skenario normal dari nomor 7. Pengujian ini tidak mensyaratkan kenaikan level atau jaminan SSR pada hard pity.

| Kasus | Perilaku API | Hasil |
|---|---|---|
| TC-06 | Login dan cookie | Lulus |
| TC-08 | Password salah | Lulus |
| TC-16 | Data dashboard | Lulus |
| TC-17 | Tambah quest | Lulus |
| TC-18 | Nama tidak valid | Lulus |
| TC-19A | Selesaikan quest dan periksa reward sesuai tier | Lulus |
| TC-24 | Hapus quest | Lulus |
| TC-25A | Gacha standar, biaya 50 gems dan item atau shards | Lulus |
| TC-32 | Data aktivitas | Lulus |
| TC-33 | Peringkat dan pencarian | Lulus |
| TC-34 | Profil pemain lain | Lulus |
| TC-36 | Koneksi database | Lulus |

Belum diuji berarti prasyarat data atau langkah sebelumnya belum terpenuhi. Pemeriksaan ini tidak mencakup tampilan browser atau identitas penyedia database.

## Performa transaksi akun A

| Transaksi | Acuan | HTTP | Durasi (ms) | Tunggu respons (ms) | Validasi |
|---|---|---:|---:|---:|---|
| Login | TC-06 | 200 | 1097.83 | 1097.83 | Lulus |
| Tambah quest | TC-17 | 200 | 35.62 | 35.62 | Lulus |
| Selesaikan quest | TC-19A | 200 | 48.20 | 48.20 | Lulus |
| Hapus quest | TC-24 | 200 | 40.01 | 40.01 | Lulus |
| Gacha standar | TC-25A | 200 | 52.02 | 52.02 | Lulus |
| Logout | Pendukung | 200 | 32.57 | 32.57 | Lulus |

6 dari 6 transaksi tervalidasi. Durasi tertinggi pada percobaan ini tercatat saat Login (1097.83 ms).
Setiap operasi diukur paling banyak sekali. Durasi HTTP mencakup pengiriman, waktu tunggu respons dan penerimaan. Waktu tunggu sudah termasuk dalam durasi. Permintaan validasi terpisah dan rendering browser tidak dihitung. Logout adalah pemeriksaan pendukung di luar jumlah kasus.

