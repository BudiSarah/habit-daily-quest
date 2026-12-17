# PPPL 8 | Gambit | Azure App Service

2026-12-17T14:38:27.270Z
https://gambit-web-171225.azurewebsites.net

Satu akun uji bersama. Tiap VU membaca dashboard, aktivitas dan leaderboard. Pembatas k6 10 request/detik. Tanpa sleep dan threshold performa. Durasi mencakup antrean k6, autentikasi dan pemeriksaan DB. GET/s dihitung dari tiga rute selama keseluruhan tahap.
Status DB connected memeriksa SELECT 1. Penyedia database perlu dikonfirmasi dari konfigurasi deployment.

| VU | Kunjungan lengkap | GET valid / dicoba | Galat HTTP/jaringan semua rute | Detik | GET/s | Median ms | p95 ms | Hasil |
|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 1 | 1 | 3 / 3 | 0 | 4.32 | 0.69 | 46.43 | - | Selesai |

## Analisis

Pada 1 VU, median tertinggi ada di dashboard (56.87 ms). DB merespons sebelum dan sesudah tahap.

VU mencakup waktu tunggu. Laju permintaan dibatasi, sehingga hasil tidak mengukur 800 request serentak, 800 akun berbeda, atau titik jenuh server. p95 ditampilkan mulai 20 sampel. Detail rute ada di hasil.json.
