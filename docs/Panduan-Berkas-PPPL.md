# Panduan berkas pengumpulan Gambit

Ganti XX dengan nomor kelompok dari ketua kelas. Gunakan identitas, versi aplikasi dan ID kebutuhan yang sama di semua berkas. Struktur berikut merupakan usulan jika dosen tidak menyediakan format khusus.

## 1. SRS_KelompokXX.pdf

- Sampul, riwayat revisi dan daftar isi.
- Pendahuluan. Tujuan, ruang lingkup, definisi dan referensi.
- Deskripsi umum. Aktor, lingkungan operasi, batasan dan asumsi.
- Kebutuhan fungsional. Kelompokkan per fitur, sertakan use case diagram dan skenario utama, alternatif serta pengecualian.
- Kebutuhan nonfungsional. Nyatakan metrik, target dan kondisi pengukuran yang disepakati.
- Antarmuka, model data, aturan bisnis dan kriteria penerimaan.

| ID contoh | Aktor | Kebutuhan | Kriteria penerimaan |
|---|---|---|---|
| FR-01 | Pengguna | Sistem mencatat penyelesaian habit sekali per hari | Permintaan kedua untuk habit yang sama ditolak tanpa menambah hadiah |

## 2. Laporan PPPL_KelompokXX.pdf

Gunakan Template-PPPL.docx. Hapus halaman panduan, lengkapi contoh dan perbarui daftar isi sebelum ekspor. Laporan memaparkan alasan memilih metode, rancangan, hasil aktual, interpretasi serta keterbatasan. Cantumkan nomor kasus uji PDHUPL agar bukti dapat dilacak.

## 3. Laporan PDHUPL_KelompokXX.pdf

Deskripsi dan hasil uji perangkat lunak. Susun sampul, daftar isi, identitas versi, jadwal, lingkungan, pelaksana, prosedur, hasil per kasus, daftar temuan, pengujian ulang, rekap dan lampiran bukti.

### Format per kasus uji

| Kolom | Isian contoh rancangan |
|---|---|
| ID kebutuhan / use case / kasus uji | FR-01 / UC-01 / TC-02 |
| Tujuan | Memastikan hadiah tidak diberikan dua kali |
| Prasyarat dan data | Pengguna login, habit miliknya selesai hari ini. Catat EXP dan gems awal. |
| Langkah | Kirim ulang permintaan penyelesaian, catat respons lalu muat ulang dashboard. |
| Hasil yang diharapkan | HTTP 400, status tetap selesai, tidak ada hadiah tambahan |
| Hasil aktual | [Respons dan perubahan data yang diamati] |
| Status | Belum diuji |
| Pelaksana dan waktu | [Nama, tanggal dan zona waktu] |
| Bukti / ID temuan | [Nama berkas, halaman atau ID bug] |
| Pemulihan dan uji ulang | [Langkah pembersihan, versi perbaikan dan hasil uji ulang] |

### Contoh keterlacakan

| Kebutuhan | Use case | Kasus uji | Status | Bukti |
|---|---|---|---|---|
| FR-01 | UC-01 | TC-01, TC-02 | Belum diuji | [isi setelah eksekusi] |
| [ID akses tamu] | [UC akses dashboard] | K6-04 | Lulus pada 1 dan 3 VU | hasil-live.json, awal_guest_valid dan bersama_guest_valid |

Rekap jumlah kasus lulus, gagal, terblokir dan belum diuji. Nyatakan penyebut persentase. Empat skenario k6 menghasilkan delapan kombinasi dan 80 pemeriksaan berulang.

## 4. PPT presentasi

Nama usulan Laporan PPT_KelompokXX.pptx. Instruksi awal tidak menentukan nama berkas presentasi.

1. Judul dan anggota.
2. Masalah yang diselesaikan Gambit dan demonstrasi singkat.
3. Aktor, kebutuhan dan cakupan uji.
4. Lingkungan, metode dan pembagian tugas.
5. Contoh unit test beserta bukti.
6. Source code, CFG dan kompleksitas.
7. BVA dan tabel keputusan.
8. Jalur independen dan hasil butir 6 sesuai arahan dosen.
9. Contoh alur use case hingga bukti PDHUPL.
10. Skenario dan kriteria k6.
11. Grafik p95 dan pembahasan keterbatasan.
12. Temuan, kesimpulan dan rekomendasi.
