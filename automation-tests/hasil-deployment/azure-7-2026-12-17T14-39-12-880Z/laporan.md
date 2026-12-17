# PPPL 8 | Gambit | Azure App Service

2026-12-17T14:39:12.880Z
https://gambit-web-171225.azurewebsites.net

Satu akun uji bersama. Tiap VU membaca dashboard, aktivitas dan leaderboard. Pembatas k6 10 request/detik. Tanpa sleep dan threshold performa. Durasi mencakup antrean k6, autentikasi dan pemeriksaan DB. GET/s dihitung dari tiga rute selama keseluruhan tahap.
Status DB connected memeriksa SELECT 1. Penyedia database perlu dikonfirmasi dari konfigurasi deployment.

| VU | Kunjungan lengkap | GET valid / dicoba | Galat HTTP/jaringan semua rute | Detik | GET/s | Median ms | p95 ms | Hasil |
|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 1 | 1 | 3 / 3 | 0 | 2.36 | 1.27 | 43.22 | - | Selesai |
| 10 | 10 | 30 / 30 | 0 | 5.51 | 5.45 | 44.57 | 220.63 | Selesai |
| 50 | 50 | 150 / 150 | 0 | 18.33 | 8.19 | 73.63 | 457.10 | Selesai |
| 100 | 100 | 300 / 300 | 0 | 33.05 | 9.08 | 53.19 | 430.78 | Selesai |
| 200 | 1 | 237 / 238 | 1 | 45.21 | 5.26 | 53.14 | 1455.51 | Terhenti |
| 400 | - | - | - | - | - | - | - | Belum dijalankan |
| 800 | - | - | - | - | - | - | - | Belum dijalankan |

## Analisis

Pada 1 VU, median tertinggi ada di dashboard (78.10 ms). DB merespons sebelum dan sesudah tahap.
Pada 10 VU, median tertinggi ada di dashboard (56.40 ms). DB merespons sebelum dan sesudah tahap.
Pada 50 VU, median tertinggi ada di activity (82.05 ms). DB merespons sebelum dan sesudah tahap.
Pada 100 VU, median tertinggi ada di dashboard (58.32 ms). DB merespons sebelum dan sesudah tahap.
Tahap 200 VU tidak lengkap. dashboard gagal, HTTP 0 Tahap ini tidak membuktikan kapasitas maksimum.

VU mencakup waktu tunggu. Laju permintaan dibatasi, sehingga hasil tidak mengukur 800 request serentak, 800 akun berbeda, atau titik jenuh server. p95 ditampilkan mulai 20 sampel. Detail rute ada di hasil.json.
