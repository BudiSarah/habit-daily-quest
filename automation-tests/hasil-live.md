# 8. Pengujian otomatis Gambit dengan Grafana k6

Target https://habit-daily-quest-phi.vercel.app | Selesai 2026-12-16T14:11:40.149Z

Pengujian memeriksa fungsi HTTP dan waktu respons pada dua tingkat beban ringan. Setiap pengguna virtual (VU) menjalankan lima putaran berurutan dengan jeda satu detik setelah setiap GET. Tahap awal memakai 1 VU, lalu tahap kedua memakai 3 VU mulai detik ke-45. Batas setiap tahap 40 detik dan batas setiap permintaan 5 detik. Target total 80 permintaan.

## 8.1 Skenario fungsional

| ID | GET | HTTP | Hasil yang diharapkan |
|---|---|---:|---|
| home | / | 200 | HTML Gambit memuat elemen root |
| db | /api/health/db | 200 | status connected |
| banner | /api/banner/limited-status | 200 | Status dan isi banner konsisten |
| guest | /api/dashboard | 401 | Tamu ditolak dengan pesan sesi tidak ditemukan |

## 8.2 Hasil pengukuran

Kriteria usulan per baris adalah jumlah sampel lengkap, seluruh pemeriksaan fungsi lulus, status HTTP di luar ekspektasi kurang dari 1%, dan p95 di bawah 1.000 ms. Respons 401 pada dashboard tanpa sesi adalah hasil yang diharapkan. Durasi HTTP mencakup pengiriman, penantian dan penerimaan respons.

| VU | ID | Sampel | Fungsi lulus | Galat HTTP | Rerata (ms) | p95 (ms) | Hasil |
|---:|---|---:|---:|---:|---:|---:|---|
| 1 | home | 5/5 | 100.00% | 0.00% | 39.24 | 52.71 | Lulus |
| 1 | db | 5/5 | 100.00% | 0.00% | 242.87 | 802.80 | Lulus |
| 1 | banner | 5/5 | 100.00% | 0.00% | 63.17 | 70.24 | Lulus |
| 1 | guest | 5/5 | 100.00% | 0.00% | 68.90 | 106.01 | Lulus |
| 3 | home | 15/15 | 100.00% | 0.00% | 36.84 | 56.32 | Lulus |
| 3 | db | 15/15 | 100.00% | 0.00% | 75.56 | 150.75 | Lulus |
| 3 | banner | 15/15 | 100.00% | 0.00% | 77.24 | 128.95 | Lulus |
| 3 | guest | 15/15 | 100.00% | 0.00% | 53.89 | 97.13 | Lulus |

## 8.3 Analisis dan batasan

8 dari 8 kombinasi skenario dan beban memenuhi seluruh kriteria.

- Pada home, p95 naik 3.61 ms saat beban berubah dari 1 ke 3 VU.
- Pada db, p95 turun 652.05 ms saat beban berubah dari 1 ke 3 VU.
- Pada banner, p95 naik 58.71 ms saat beban berubah dari 1 ke 3 VU.
- Pada guest, p95 turun 8.88 ms saat beban berubah dari 1 ke 3 VU.

Perbandingan hanya dilakukan untuk respons valid dengan sampel lengkap. Dengan 5 dan 15 sampel per rute, p95 sensitif terhadap nilai ekstrem. Jaringan, cache dan waktu inisialisasi Vercel dapat memengaruhi selisih antartahap. Ulangi beberapa kali pada waktu berbeda sebelum menarik kesimpulan tentang kapasitas.

Cakupan terbatas pada HTTP publik dan akses tamu. Skrip tidak menjalankan JavaScript antarmuka, login, perubahan habit, atau gacha. Uji beban lebih tinggi dan transaksi akun sebaiknya dilakukan di lingkungan staging dengan data uji.
