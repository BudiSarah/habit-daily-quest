# PPPL 8 | Gambit | Azure App Service

2026-12-17T14:46:45.840Z
https://gambit-web-171225.azurewebsites.net

Satu akun uji bersama. Tiap VU membaca dashboard, aktivitas dan leaderboard. Pembatas k6 10 request/detik. Tanpa sleep dan threshold performa. Durasi mencakup antrean k6, autentikasi dan pemeriksaan DB. GET/s dihitung dari tiga rute selama keseluruhan tahap.
Status DB connected memeriksa SELECT 1. Penyedia database perlu dikonfirmasi dari konfigurasi deployment.
Timeout per permintaan mengikuti bawaan k6 (60 detik). Latensi hanya mencakup GET fitur dengan respons HTTP.

| VU | Iterasi k6 | GET valid / tercatat | Galat HTTP/jaringan semua rute | Detik | GET/s | Median ms | p95 ms | Hasil |
|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 1 | 1 | 3 / 3 | 0 | 2.73 | 1.10 | 39.15 | - | Selesai |
| 10 | 10 | 30 / 30 | 0 | 5.99 | 5.00 | 47.60 | 354.64 | Selesai |
| 50 | 50 | 150 / 150 | 0 | 19.83 | 7.56 | 42.37 | 308.83 | Selesai |
| 100 | 100 | 300 / 300 | 0 | 31.71 | 9.46 | 39.13 | 297.27 | Selesai |
| 200 | 200 | 600 / 600 | 0 | 62.08 | 9.66 | 39.20 | 358.90 | Selesai |
| 400 | 1 | 513 / 514 | 1 | 105.11 | 4.89 | 40.57 | 304.83 | Terhenti |
| 800 | - | - | - | - | - | - | - | Belum dijalankan |

## Analisis

Pada 1 VU, median tertinggi ada di dashboard (90.35 ms). DB merespons sebelum dan sesudah tahap.
Pada 10 VU, median tertinggi ada di rank (74.60 ms). DB merespons sebelum dan sesudah tahap.
Pada 50 VU, median tertinggi ada di rank (49.09 ms). DB merespons sebelum dan sesudah tahap.
Pada 100 VU, median tertinggi ada di dashboard (43.97 ms). DB merespons sebelum dan sesudah tahap.
Pada 200 VU, median tertinggi ada di dashboard (44.14 ms). DB merespons sebelum dan sesudah tahap.
Tahap 400 VU tidak lengkap. activity gagal, HTTP 502. Dari 1200 GET fitur, 513 valid, 1 gagal dan 686 belum tercatat. Tahap ini tidak membuktikan kapasitas maksimum.

VU mencakup waktu tunggu. Laju permintaan dibatasi, sehingga hasil tidak mengukur 800 request serentak, 800 akun berbeda, atau titik jenuh server. p95 ditampilkan mulai 20 sampel. Detail rute ada di hasil.json.
