# PPPL nomor 8 | Analisis hasil pengujian API Gambit di Azure

Pada 17 Desember 2026 pukul 22.33.19–22.55.15 WIB, k6 menyelesaikan rangkaian pengujian API Gambit dalam 21 menit 56 detik. Dari 11.057 permintaan HTTP, 24 digunakan untuk uji fungsi, 10.927 untuk membaca fitur pada tujuh tahap beban, 70 untuk pengukuran awal dan pemulihan, serta 36 untuk autentikasi dan pemeriksaan database pada sembilan sesi pengukuran. Respons penolakan yang diharapkan pada uji negatif dinilai sesuai kontrak API.

## Fungsi dan transaksi

Seluruh 12 kasus API lulus. TC-19A menguji penyelesaian quest dan pemberian reward sesuai tier. TC-25A memeriksa pengurangan 50 gems serta penerimaan item atau shards. Kedua variasi ini tidak mensyaratkan kenaikan level atau hard pity. Pemeriksaan DB berhasil, tetapi identitas penyedia database tetap memerlukan konfirmasi konfigurasi deployment.

Seluruh enam transaksi tervalidasi. Login memerlukan 1.097,83 ms, tambah quest 35,62 ms, penyelesaian quest 48,20 ms, hapus quest 40,01 ms, gacha standar 52,02 ms, dan logout 32,57 ms. Setiap transaksi diukur sekali. Login layak diukur ulang untuk mengetahui apakah waktu di atas satu detik konsisten. Durasi mengukur HTTP dan tidak mencakup rendering atau animasi.

## Beban dan perubahan performa

| VU | Batas RPS | GET valid | GET/detik aktual | Median ms | p95 ms | p99 ms |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1 | 7 | 0,69 | 38,44 | 43,18 | 44,49 |
| 10 | 2 | 70 | 1,89 | 40,47 | 49,05 | 129,73 |
| 50 | 4 | 350 | 3,93 | 38,01 | 68,75 | 162,04 |
| 100 | 6 | 700 | 5,93 | 36,93 | 56,78 | 131,10 |
| 200 | 8 | 1.400 | 7,93 | 37,35 | 140,35 | 354,66 |
| 400 | 9 | 2.800 | 8,96 | 38,38 | 197,91 | 330,71 |
| 800 | 10 | 5.600 | 9,97 | 37,03 | 174,87 | 423,39 |

Seluruh GET pada tujuh tahap valid dengan tingkat kegagalan 0%. Di setiap tahap, semua VU berbagi satu sesi. Laju GET aktual menggunakan durasi tahap termasuk autentikasi dan pemeriksaan DB. Persentil pada jumlah sampel kecil perlu dibaca dengan hati-hati.

Median agregat berada pada kisaran 36,93–40,47 ms. Sebagian respons melambat mulai tahap 200 VU. Dari 400 ke 800 VU, p95 agregat turun dari 197,91 menjadi 174,87 ms, tetapi p99 naik dari 330,71 menjadi 423,39 ms. Pada dashboard, p95 naik dari 245,80 menjadi 398,46 ms, paling tinggi di antara tujuh fitur pada 800 VU. Prioritaskan penelusuran durasi permintaan dashboard dan kueri terkait di Azure pada pukul 15.45.50–15.55.12 UTC.

## Pemulihan dan kesimpulan

Pada 1 VU, seluruh 35 GET awal dan 35 GET setelah beban valid. Median turun dari 38,63 menjadi 33,74 ms, tetapi p95 naik dari 51,03 menjadi 71,54 ms. Rute profil pemain mencatat waktu maksimum 578,28 ms setelah beban. Dengan lima sampel per fitur, belum cukup bukti untuk memastikan kestabilan jangka panjang atau menentukan durasi pemulihan.

Gambit menyelesaikan skenario tertinggi pada 9,97 GET fitur per detik dengan batas 10 RPS. Pengujian menunjukkan layanan tersedia pada beban terukur. Satu sesi bersama dan pembatasan laju membuat kapasitas maksimum pengguna unik maupun titik jenuh belum diketahui. Tidak ada ambang kelulusan performa yang ditetapkan. HTTP 502 pada pengujian terdahulu tidak muncul kembali pada sesi ini. Perbedaan rute dan batas laju antarsesi tidak memungkinkan kesimpulan bahwa penyebabnya sudah teratasi.

Rincian tersedia di [laporan fungsi](fungsi/laporan.md), [laporan per fitur](laporan.md) dan [data k6](hasil.json).
