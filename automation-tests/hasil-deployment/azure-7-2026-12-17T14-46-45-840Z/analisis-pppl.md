# PPPL 8 | Analisis pengujian beban API Gambit di Azure

Pada 17 Desember 2026 pukul 21.46.45 WIB, k6 memulai pengujian dashboard, riwayat aktivitas, dan leaderboard level. Setiap pengguna virtual (VU) dijadwalkan membaca tiga fitur tersebut secara berurutan. Semua VU memakai satu sesi akun bersama per tahap. Laju dibatasi 10 permintaan per detik. Timeout permintaan mengikuti bawaan k6 sebesar 60 detik.

## Hasil

| VU | GET valid / tercatat | Target GET | GET/detik | Median (ms) | p95 (ms) | Status |
|---:|---:|---:|---:|---:|---:|---|
| 1 | 3/3 | 3 | 1,10 | 39,15 | – | Selesai |
| 10 | 30/30 | 30 | 5,00 | 47,60 | 354,64 | Selesai |
| 50 | 150/150 | 150 | 7,56 | 42,37 | 308,83 | Selesai |
| 100 | 300/300 | 300 | 9,46 | 39,13 | 297,27 | Selesai |
| 200 | 600/600 | 600 | 9,66 | 39,20 | 358,90 | Selesai |
| 400 | 513/514 | 1.200 | 4,89 | 40,57 | 304,83 | Terhenti |
| 800 | – | 2.400 | – | – | – | Belum dijalankan |

Lima tahap pertama menghasilkan 1.083 GET fitur valid tanpa kegagalan. Pada 200 VU, 95% waktu respons GET fitur berada di sekitar atau di bawah 359 ms. GET/detik dihitung dengan membagi jumlah GET fitur yang tercatat dengan durasi tahap termasuk autentikasi, antrean k6 dan pemeriksaan database.

## Insiden 400 VU

Pada 21.50.33 WIB (14.50.33 UTC), k6 mencatat penghentian setelah GET /api/activity-history menerima HTTP 502 Bad Gateway. Skrip memanggil exec.test.abort saat validasi gagal. Log menunjukkan respons HTTP dari jalur layanan. Tidak ada bukti bahwa timeout 60 detik k6 memicu penghentian ini.

Dari 1.200 GET fitur yang direncanakan, 514 memiliki hasil (42,83%). Sebanyak 513 valid dan satu gagal (0,19% dari hasil tercatat). Status 686 GET lainnya tidak diketahui. Sampel 400 VU tidak memiliki data latensi leaderboard. Nilai p95 yang lebih rendah pada tahap parsial tidak membuktikan peningkatan kinerja.

## Kesimpulan dan tindak lanjut

Tahap tertinggi yang selesai adalah 200 VU dalam konfigurasi ini. Kapasitas maksimum dan jumlah pengguna unik yang dapat dilayani bersamaan belum dapat ditentukan. Hasil ini mencakup tiga rute baca. Pengujian fungsi 16 kasus dilaporkan terpisah jika sudah dijalankan.

Pada kode proyek di server/server.js baris 526–550, penanganan galat kueri riwayat aktivitas mengembalikan HTTP 500. Untuk menelusuri 502, pemilik deployment dapat mencocokkan log HTTP App Service dan log aplikasi sepanjang 14.48–14.51 UTC. Periksa apakah permintaan sampai ke aplikasi, kode respons aplikasi, restart instans, serta galat koneksi PostgreSQL pada waktu terkait. Periksa pemulihan menggunakan smoke test sebelum mengulang beban.

Sumber: [hasil k6](hasil.json), [laporan otomatis](laporan.md), log terminal pengguna, dan [skrip pengujian](../../azure-stages.js).
