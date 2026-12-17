# PPPL 8 | Pengujian API Gambit di Azure

https://gambit-web-171225.azurewebsites.net | 2026-12-17T15:33:19.141Z

## Fungsi

12 Lulus | 0 Gagal | 0 Belum diuji | 0 Tanpa respons HTTP

[Detail 12 kasus termasuk TC-19A dan TC-25A](fungsi/laporan.md)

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

## Performa dan beban

Satu sesi bersama per tahap. Setiap putaran membaca tujuh fitur tanpa sleep atau threshold performa. Hanya tahap beban memakai batas RPS. GET/detik dihitung selama keseluruhan tahap termasuk autentikasi dan pemeriksaan DB. Latensi hanya mencakup GET fitur dengan respons HTTP.

| Tahap | Batas RPS | Putaran per VU | Valid / tercatat | Gagal | Belum tercatat | GET/detik | Median ms | p95 ms | Hasil |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Awal 1 VU | – | 5 | 35/35 | 0 | 0 | 12.02 | 38.63 | 51.03 | Selesai |
| Beban 1 VU | 1 | 1 | 7/7 | 0 | 0 | 0.69 | 38.44 | 43.18 | Selesai |
| Beban 10 VU | 2 | 1 | 70/70 | 0 | 0 | 1.89 | 40.47 | 49.05 | Selesai |
| Beban 50 VU | 4 | 1 | 350/350 | 0 | 0 | 3.93 | 38.01 | 68.75 | Selesai |
| Beban 100 VU | 6 | 1 | 700/700 | 0 | 0 | 5.93 | 36.93 | 56.78 | Selesai |
| Beban 200 VU | 8 | 1 | 1400/1400 | 0 | 0 | 7.93 | 37.35 | 140.35 | Selesai |
| Beban 400 VU | 9 | 1 | 2800/2800 | 0 | 0 | 8.96 | 38.38 | 197.91 | Selesai |
| Beban 800 VU | 10 | 1 | 5600/5600 | 0 | 0 | 9.97 | 37.03 | 174.87 | Selesai |
| Pemulihan 1 VU | – | 5 | 35/35 | 0 | 0 | 10.23 | 33.74 | 71.54 | Selesai |

7 dari 7 tahap beban selesai. 

## Evaluasi saat beban meningkat

Dari Beban 400 VU ke Beban 800 VU, p95 berubah dari 197.91 menjadi 174.87 ms. Laju GET berubah dari 8.96 menjadi 9.97 per detik.

- 1 ke 10 VU, perubahan p95 5.87 ms dan perubahan GET/detik 1.19.
- 10 ke 50 VU, perubahan p95 19.71 ms dan perubahan GET/detik 2.04.
- 50 ke 100 VU, perubahan p95 -11.97 ms dan perubahan GET/detik 2.00.
- 100 ke 200 VU, perubahan p95 83.57 ms dan perubahan GET/detik 2.01.
- 200 ke 400 VU, perubahan p95 57.55 ms dan perubahan GET/detik 1.02.
- 400 ke 800 VU, perubahan p95 -23.04 ms dan perubahan GET/detik 1.02.

Batas laju k6 dapat menimbulkan antrean. Jumlah VU tidak menunjukkan jumlah pengguna unik atau request simultan. Data ini belum menetapkan titik jenuh atau penyebab galat.

## Pemulihan

Dari Awal 1 VU ke Pemulihan 1 VU, p95 berubah dari 51.03 menjadi 71.54 ms. Laju GET berubah dari 12.02 menjadi 10.23 per detik.

Login, tujuh rute baca, logout dan pemeriksaan DB berhasil setelah beban. Satu pengukuran tidak menentukan durasi pemulihan.

## Detail per fitur (ms)

| Tahap | Fitur | Rerata | Median | p90 | p95 | p99 | Maksimum |
|---|---|---:|---:|---:|---:|---:|---:|
| Awal 1 VU | dashboard | 44.63 | 40.99 | 54.48 | 58.73 | 62.13 | 62.98 |
| Awal 1 VU | activity | 32.69 | 33.24 | 34.13 | 34.30 | 34.43 | 34.47 |
| Awal 1 VU | rank | 42.88 | 42.79 | 45.21 | 45.83 | 46.34 | 46.46 |
| Awal 1 VU | streak | 44.23 | 41.66 | 51.22 | 51.34 | 51.44 | 51.47 |
| Awal 1 VU | profile | 36.94 | 38.63 | 39.31 | 39.43 | 39.53 | 39.56 |
| Awal 1 VU | shop | 35.25 | 35.40 | 36.92 | 37.21 | 37.44 | 37.50 |
| Awal 1 VU | banner | 36.30 | 33.19 | 41.61 | 42.37 | 42.97 | 43.12 |
| Beban 1 VU | dashboard | 39.35 | 39.35 | 39.35 | 39.35 | 39.35 | 39.35 |
| Beban 1 VU | activity | 33.69 | 33.69 | 33.69 | 33.69 | 33.69 | 33.69 |
| Beban 1 VU | rank | 44.82 | 44.82 | 44.82 | 44.82 | 44.82 | 44.82 |
| Beban 1 VU | streak | 38.44 | 38.44 | 38.44 | 38.44 | 38.44 | 38.44 |
| Beban 1 VU | profile | 39.12 | 39.12 | 39.12 | 39.12 | 39.12 | 39.12 |
| Beban 1 VU | shop | 34.31 | 34.31 | 34.31 | 34.31 | 34.31 | 34.31 |
| Beban 1 VU | banner | 33.13 | 33.13 | 33.13 | 33.13 | 33.13 | 33.13 |
| Beban 10 VU | dashboard | 53.24 | 44.39 | 59.25 | 94.52 | 122.74 | 129.79 |
| Beban 10 VU | activity | 35.83 | 35.30 | 42.65 | 42.72 | 42.78 | 42.79 |
| Beban 10 VU | rank | 41.67 | 41.52 | 45.31 | 45.34 | 45.37 | 45.38 |
| Beban 10 VU | streak | 41.77 | 41.42 | 45.73 | 45.75 | 45.76 | 45.77 |
| Beban 10 VU | profile | 39.78 | 39.17 | 43.64 | 47.44 | 50.49 | 51.25 |
| Beban 10 VU | shop | 47.48 | 39.88 | 53.27 | 91.49 | 122.06 | 129.70 |
| Beban 10 VU | banner | 33.88 | 33.48 | 36.52 | 38.56 | 40.20 | 40.61 |
| Beban 50 VU | dashboard | 49.71 | 43.30 | 63.16 | 89.41 | 125.03 | 130.00 |
| Beban 50 VU | activity | 36.08 | 33.31 | 37.87 | 38.54 | 91.41 | 139.56 |
| Beban 50 VU | rank | 43.75 | 40.09 | 49.71 | 65.77 | 90.56 | 109.33 |
| Beban 50 VU | streak | 64.27 | 43.26 | 91.21 | 148.45 | 399.28 | 423.99 |
| Beban 50 VU | profile | 46.58 | 41.10 | 51.32 | 90.92 | 163.53 | 165.00 |
| Beban 50 VU | shop | 36.15 | 34.87 | 41.31 | 41.90 | 55.70 | 63.39 |
| Beban 50 VU | banner | 35.77 | 32.68 | 41.21 | 46.26 | 87.46 | 122.45 |
| Beban 100 VU | dashboard | 41.66 | 39.94 | 45.66 | 50.10 | 67.78 | 121.57 |
| Beban 100 VU | activity | 33.32 | 32.19 | 37.24 | 38.62 | 40.26 | 59.30 |
| Beban 100 VU | rank | 47.40 | 39.74 | 48.22 | 125.88 | 148.84 | 149.54 |
| Beban 100 VU | streak | 47.76 | 40.41 | 54.52 | 81.11 | 113.30 | 377.48 |
| Beban 100 VU | profile | 37.70 | 34.64 | 42.41 | 47.01 | 68.55 | 127.76 |
| Beban 100 VU | shop | 38.85 | 34.65 | 47.27 | 60.05 | 80.19 | 145.54 |
| Beban 100 VU | banner | 35.97 | 31.84 | 38.98 | 57.78 | 87.29 | 150.55 |
| Beban 200 VU | dashboard | 48.42 | 39.85 | 55.24 | 78.87 | 300.90 | 396.07 |
| Beban 200 VU | activity | 47.29 | 32.65 | 46.02 | 136.37 | 329.16 | 577.35 |
| Beban 200 VU | rank | 58.35 | 38.94 | 104.61 | 158.99 | 273.91 | 462.68 |
| Beban 200 VU | streak | 50.74 | 40.22 | 51.61 | 107.70 | 263.36 | 381.44 |
| Beban 200 VU | profile | 42.80 | 36.78 | 52.06 | 70.81 | 159.79 | 214.50 |
| Beban 200 VU | shop | 73.03 | 36.66 | 159.65 | 255.69 | 559.46 | 680.10 |
| Beban 200 VU | banner | 46.50 | 32.57 | 45.92 | 63.09 | 439.08 | 598.65 |
| Beban 400 VU | dashboard | 91.95 | 48.32 | 166.21 | 245.80 | 404.07 | 2155.28 |
| Beban 400 VU | activity | 80.16 | 34.60 | 187.21 | 237.27 | 394.85 | 474.16 |
| Beban 400 VU | rank | 64.93 | 41.54 | 132.35 | 165.92 | 199.30 | 271.44 |
| Beban 400 VU | streak | 55.51 | 40.52 | 92.10 | 146.99 | 205.23 | 624.03 |
| Beban 400 VU | profile | 38.00 | 34.38 | 40.93 | 46.18 | 135.47 | 295.07 |
| Beban 400 VU | shop | 59.89 | 34.78 | 138.53 | 235.28 | 323.89 | 388.80 |
| Beban 400 VU | banner | 64.85 | 33.36 | 172.65 | 218.19 | 345.59 | 531.56 |
| Beban 800 VU | dashboard | 100.92 | 41.72 | 285.89 | 398.46 | 691.42 | 1514.41 |
| Beban 800 VU | activity | 54.80 | 32.74 | 88.65 | 140.13 | 307.06 | 830.37 |
| Beban 800 VU | rank | 58.00 | 38.92 | 98.44 | 145.77 | 344.61 | 488.39 |
| Beban 800 VU | streak | 52.38 | 40.26 | 67.50 | 106.04 | 265.47 | 414.95 |
| Beban 800 VU | profile | 57.95 | 34.21 | 84.48 | 169.01 | 317.59 | 1215.90 |
| Beban 800 VU | shop | 51.19 | 33.81 | 91.38 | 152.05 | 246.95 | 507.03 |
| Beban 800 VU | banner | 39.61 | 31.70 | 47.25 | 86.25 | 172.34 | 317.79 |
| Pemulihan 1 VU | dashboard | 37.70 | 37.65 | 41.24 | 42.33 | 43.21 | 43.43 |
| Pemulihan 1 VU | activity | 29.61 | 29.22 | 30.51 | 30.59 | 30.66 | 30.67 |
| Pemulihan 1 VU | rank | 37.00 | 37.91 | 38.74 | 38.80 | 38.85 | 38.86 |
| Pemulihan 1 VU | streak | 40.38 | 38.46 | 45.33 | 47.62 | 49.45 | 49.90 |
| Pemulihan 1 VU | profile | 160.75 | 39.91 | 395.77 | 487.02 | 560.03 | 578.28 |
| Pemulihan 1 VU | shop | 31.99 | 32.38 | 33.33 | 33.47 | 33.58 | 33.61 |
| Pemulihan 1 VU | banner | 31.46 | 31.41 | 32.64 | 32.83 | 32.99 | 33.02 |

Persentil per fitur pada jumlah sampel kecil bersifat deskriptif. Status connected hanya mengonfirmasi pemeriksaan DB saat itu.
