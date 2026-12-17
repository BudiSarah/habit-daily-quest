# PPPL 8 · Pengujian API Gambit dengan k6

**Pengujian langsung Azure App Service**

Mulai 2026-12-17T08:52:24.510Z · https://gambit-web-171225.azurewebsites.net · ID 2620044b4

Halaman utama belum terverifikasi.

| Tahap | VU | Valid / percobaan | Galat HTTP atau jaringan | Durasi (s) | Req/s | Hasil |
|---|---:|---:|---:|---:|---:|---|
| publik | 1 | 0 / 1 | 1 | 0.12 | – | Terhenti |

## Analisis

1 percobaan tanpa respons HTTP. Periksa jaringan dan izin mesin penguji. Penyebab di server belum dapat disimpulkan.
Data belum cukup untuk membandingkan performa 1 → 3 → 1 VU.

## Detail waktu HTTP (ms)

| Tahap | Operasi | Valid / total | Rata-rata | Median | p95 | Maks |
|---|---|---:|---:|---:|---:|---:|
| publik | home | 0 / 1 | – | – | – | – |

Satu pemeriksaan per permintaan mencakup status dan isi respons. HTTP 400 dan 401 yang diharapkan dihitung valid. Durasi HTTP mencakup pengiriman, tunggu, dan penerimaan tanpa DNS, koneksi awal, atau rendering browser. Req/s mencakup jeda pengguna. p95 disembunyikan untuk sampel di bawah 20 per operasi. Tidak ada ambang kelulusan waktu selain timeout 15 detik per permintaan.
