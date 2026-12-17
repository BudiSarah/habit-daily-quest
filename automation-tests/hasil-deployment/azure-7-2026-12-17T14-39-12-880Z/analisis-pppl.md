# PPPL nomor 8 | Analisis beban API Gambit di Azure App Service

Pengujian dimulai pada 17 Desember 2026 pukul 21.39.12 WIB. Setiap pengguna virtual (VU) menggunakan sesi akun yang sama untuk membaca dashboard, riwayat aktivitas, lalu leaderboard level. k6 membatasi laju hingga 10 permintaan per detik. Angka di bawah hanya menghitung tiga GET fitur. Pemeriksaan DB dan autentikasi terpisah.

| VU | Target GET | GET tercatat | Valid | Galat | GET/detik | Median (ms) | p95 (ms) |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 3 | 3 | 3 | 0 | 1,27 | 43,22 | – |
| 10 | 30 | 30 | 30 | 0 | 5,45 | 44,57 | 220,63 |
| 50 | 150 | 150 | 150 | 0 | 8,19 | 73,63 | 457,10 |
| 100 | 300 | 300 | 300 | 0 | 9,08 | 53,19 | 430,78 |
| 200 (parsial) | 600 | 238 | 237 | 1 | 5,26 | 53,14 | 1.455,51 |

## Temuan

Empat tahap pertama selesai dengan 483 dari 483 GET valid. Pada tahap 200 VU, satu GET dashboard mencapai timeout 10 detik. k6 mencatat HTTP 0 karena tidak menerima status HTTP. Skrip memanggil exec.test.abort saat validasi gagal. Tahap 400 dan 800 VU belum dijalankan.

Pada tahap 200 VU, 237 dari 238 GET tercatat valid (99,58%). Satu GET gagal (0,42%). Sebanyak 362 dari 600 GET yang direncanakan tidak memiliki hasil tercatat saat tahap dihentikan. Status pengiriman masing-masing tidak diketahui. Sampel parsial tidak mewakili seluruh tahap.

Median hampir sama pada 100 dan 200 VU, tetapi sebagian respons melambat. p95 dashboard meningkat dari 481,41 menjadi 1.772,78 ms. Ini berarti sekitar 95% respons dashboard yang terukur pada tahap 200 VU selesai dalam 1,77 detik atau kurang. Timeout tanpa status HTTP tidak masuk perhitungan latensi. Tidak ada sampel latensi leaderboard pada 200 VU. Angka iterasi k6 tidak dapat dijadikan bukti bahwa seluruh rute berhasil dikunjungi saat tahap dihentikan.

## Kesimpulan dan verifikasi

Tahap tertinggi yang selesai pada pengujian ini adalah 100 VU dengan 9,08 GET fitur/detik. Satu sesi bersama dan pembatasan laju membuat kapasitas maksimum pengguna unik belum dapat ditentukan. Data klien juga belum cukup untuk mengaitkan timeout dengan PostgreSQL, App Service, atau jaringan.

Periksa log permintaan dashboard dan durasi query database sekitar pukul 21.40.38 WIB (14.40.38 UTC), termasuk 10 detik sebelumnya. Lihat apakah request tiba di aplikasi dan kapan selesai. Cocokkan dengan metrik CPU, koneksi database, serta galat jaringan. Status DB connected hanya membuktikan keberhasilan SELECT 1 saat pemeriksaan.

Sumber data adalah hasil.json, laporan.md, log terminal k6 pengguna, dan konfigurasi azure-stages.js. Hasil ini mencakup pengukuran beban API, terpisah dari 16 kasus fungsional.
