# Laporan PPPL
## Gambit | Habit Daily Quest
Tugas Besar Pengujian Perangkat Lunak
[Logo perguruan tinggi]
Kelompok [XX]   /   Kelas [kelas]
| Nama mahasiswa | NIM | Kontribusi |
|---|---|---|
| [Ketua] | [NIM] | [Bagian] |
| [Anggota] | [NIM] | [Bagian] |
| [Anggota] | [NIM] | [Bagian] |
Dosen pengampu [nama dan gelar]
[Program studi] • [Fakultas]
[Universitas] • [Tahun akademik]

# Panduan penyusunan
Hapus halaman panduan ini sebelum ekspor PDF. Ganti teks dalam kurung siku, sesuaikan contoh dengan SRS kelompok, lalu perbarui daftar isi. Contoh rancangan uji belum membuktikan bahwa pengujian sudah dilakukan.
## Pemetaan tugas
| Butir | Bagian | Bukti yang perlu disertakan |
|---|---|---|
| 1 | 3.1 | Kode unit test dan hasil eksekusi |
| 2 | 3.2 | Kode bernomor, CFG, perhitungan dan interpretasi |
| 3 | 3.3 | Analisis batas untuk lima fungsi |
| 4 | 3.4 | Lima tabel keputusan beserta aturan |
| 5 | 3.5 | Jalur independen dan data uji satu modul |
| 6 | 3.6 | Metode sesuai materi dosen dan bukti uji |
| 7 | 3.7 | Semua skenario, kasus uji dan keterlacakan |
| 8 | 4.1–4.4 | Skrip, konfigurasi, hasil dan analisis k6 |
| 9 | Seluruh dokumen | Sampul, daftar isi, penomoran dan lampiran |
## Dua hal yang perlu dikonfirmasi
Proyek Gambit menggunakan JavaScript. Aturan tugas menyebut Java atau PHP serta JUnit atau PHPUnit. Pastikan dosen menyetujui pilihan proyek dan framework sebelum menyatakan butir 1 terpenuhi.
Istilah pada butir 6 tertulis “slide-based testing”. Pertahankan istilah tersebut sampai dosen mengonfirmasi metode yang dimaksud. Jangan langsung menggantinya dengan state-based testing.
## Bahan yang sudah ada
TESTING_REPORT.md memuat bahan analisis batas dan tabel keputusan. Periksa kembali terhadap kode terkini. File server/tests/server.test.js memuat 45 kasus API berbasis Jest dan Supertest dengan basis data tiruan. Bukti k6 tersedia di folder automation-tests.

# Daftar isi
[Di Word, gunakan References → Table of Contents → Automatic Table. Perbarui setelah semua bab selesai.]
## Daftar gambar
[Gambar 2.1 Diagram use case Gambit — halaman …]
[Gambar 3.1 Control flow graph — halaman …]
[Gambar 4.1 Hasil eksekusi k6 — halaman …]
## Daftar tabel
[Tabel 3.1 Hasil unit testing — halaman …]
[Tabel 4.1 Hasil pengujian k6 — halaman …]
## Ringkasan
[Tulis pada tahap akhir. Ringkas tujuan, versi aplikasi, cakupan, metode, jumlah kasus lulus dan gagal, temuan terpenting, serta keterbatasan dalam satu paragraf.]

# BAB I • Pendahuluan
## 1.1 Latar belakang
Gambit membantu pengguna membangun kebiasaan melalui quest harian. Saat pengguna menyelesaikan quest, sistem memperbarui progres dan memberikan EXP serta gems. Kesalahan pada proses ini dapat menyebabkan progres hilang atau hadiah diberikan dua kali.
## 1.2 Rumusan masalah
1. Apakah validasi data dan aturan penyelesaian quest sesuai dengan kebutuhan pengguna?
2. Jalur logika mana yang perlu diuji agar setiap keputusan penting diperiksa?
3. Bagaimana waktu respons layanan publik ketika jumlah pengguna virtual bertambah?
## 1.3 Tujuan
[Hubungkan setiap tujuan dengan rumusan masalah dan ukuran keberhasilan. Contoh: memeriksa bahwa penyelesaian kedua pada hari yang sama tidak menambah hadiah.]
## 1.4 Ruang lingkup
[Daftar modul, peran pengguna, versi atau commit aplikasi, lingkungan uji, serta fitur yang dikecualikan beserta alasannya.]
## 1.5 Sistematika laporan
Bab II menjelaskan aplikasi dan rencana pengujian. Bab III membahas pengujian struktur kode dan fungsi. Bab IV menyajikan pengukuran otomatis. Bab V merangkum temuan dan rekomendasi.

# BAB II • Gambaran aplikasi dan rencana uji
## 2.1 Deskripsi sistem
Gambit merupakan aplikasi web pelacak kebiasaan. Pengguna mengelola habit, menyelesaikan quest, memperoleh hadiah, dan melihat peringkat. Administrator mengelola banner.
[Tambahkan diagram use case dan jelaskan hubungan aktor dengan fitur.]
## 2.2 Lingkungan pengujian
| Komponen | Konfigurasi |
|---|---|
| Antarmuka | React dan Vite |
| Backend | Node.js dan Express |
| Basis data | PostgreSQL, versi aktual [verifikasi] |
| Perangkat | [OS, CPU, RAM dan jenis jaringan penguji] |
| Versi aplikasi | [Commit atau ID deployment yang diuji] |
| Alat uji | [Framework unit yang disetujui], Jest dan Supertest untuk API, Grafana k6 untuk HTTP |
## 2.3 Dasar pengujian
[Definisikan unit testing, CFG, kompleksitas siklomatik, BVA, decision table, basis path dan metode butir 6. Cantumkan rujukan materi kuliah dan alasan pemilihannya.]
## 2.4 Kriteria dan data uji
[Nyatakan kriteria lulus sebelum pengujian. Pisahkan data uji dari akun pribadi. Jelaskan cara mengembalikan kondisi awal setelah tes yang mengubah data.]
## 2.5 Pemetaan kebutuhan
| ID SRS | Kebutuhan contoh | Risiko | Metode |
|---|---|---|---|
| FR-01 | Pengguna menyelesaikan habit sekali sehari | Hadiah ganda | Skenario dan kasus uji |
| FR-02 | Pengguna memasukkan username yang valid | Data ditolak secara keliru | BVA dan tabel keputusan |
| NFR-01 | [Target waktu respons yang disepakati] | Respons lambat | k6 |
[Samakan semua ID contoh dengan SRS dan PDHUPL kelompok.]

# BAB III • Pengujian struktur dan fungsi
## 3.1 Unit testing
[Butir 1. Cantumkan nama fungsi, lokasi kode, perilaku yang diharapkan, dependensi yang diisolasi, framework yang disetujui, perintah eksekusi dan hasilnya.]
| ID | Fungsi dan masukan | Harapan | Aktual | Status |
|---|---|---|---|---|
| UT-01 | parseId("7") | 7 | [isi] | Belum diuji |
| UT-02 | parseId("0") | null | [isi] | Belum diuji |
[Tempel kode fungsi dan kode pengujian. Lampirkan bukti eksekusi. Pisahkan hasil integrasi API dari hasil pengujian fungsi terisolasi.]
## 3.2 Control flow graph dan cyclomatic complexity
Contoh modul untuk butir 2 dan 5 diambil dari server/auth/validation.js.
    function parseId(value) {
      const id = Number(value);
      return Number.isInteger(id) && id > 0 ? id : null;
    }
Contoh penomoran simpul dengan evaluasi singkat operator AND.
1. Mulai dan konversi masukan menjadi angka.
2. Apakah id bilangan bulat? Ya menuju 3, tidak menuju 5.
3. Apakah id lebih besar dari nol? Ya menuju 4, tidak menuju 5.
4. Kembalikan id lalu menuju 6.
5. Kembalikan null lalu menuju 6.
6. Selesai.
[Gambar 3.1. Gambar enam simpul sesuai nomor di atas. Beri label Ya dan Tidak pada setiap cabang.]
Graf memiliki 7 sisi, 6 simpul dan 1 komponen terhubung. V(G) = E − N + 2P = 7 − 6 + 2(1) = 3. Dua keputusan menghasilkan tiga jalur independen. Dengan cakupan logika sesempit ini, modul relatif sederhana untuk diuji. Angka ini hanya berlaku untuk model graf di atas.

# BAB III • Analisis kasus uji
## 3.3 Boundary value analysis
Butir 3. Usulan lima fungsi dari TESTING_REPORT.md adalah isValidPassword, isValidUsername, parseId, performGachaPull dan verifyAccessToken. Untuk fungsi yang menggunakan waktu atau peluang, kendalikan jam atau nilai acak agar hasil dapat diulang.
[Ulangi tabel untuk setiap fungsi. Nyatakan domain, batas bawah atau atas, nilai tepat di batas, nilai di kedua sisi dan contoh normal.]
| ID | Panjang username | Contoh data | Harapan |
|---|---|---|---|
| BV-01 | 2 | aa | Ditolak |
| BV-02 | 3 | aaa | Diterima |
| BV-03 | 4 | aaaa | Diterima |
| BV-04 | 20 | Huruf a sebanyak 20 | Diterima |
| BV-05 | 49 | Huruf a sebanyak 49 | Diterima |
| BV-06 | 50 | Huruf a sebanyak 50 | Diterima |
| BV-07 | 51 | Huruf a sebanyak 51 | Ditolak |
Contoh ini mempertahankan jenis karakter yang valid dan mengubah panjang setelah penghapusan spasi luar.
## 3.4 Decision table analysis
Butir 4. Susun satu tabel per fungsi. Kandidatnya adalah isValidEmail, isValidUsername, rotateSession, handler login dan handler penukaran item toko.
| Kondisi atau aksi isValidUsername | R1 | R2 | R3 | R4 |
|---|---|---|---|---|
| Panjang 3–50 setelah trim | Ya | Ya | Tidak | Tidak |
| Semua karakter diizinkan | Ya | Tidak | Ya | Tidak |
| Terima username | Ya | Tidak | Tidak | Tidak |
| Contoh masukan | arya_1 | arya! | ab | a! |
[Petakan tiap kolom aturan ke ID kasus uji. Jelaskan kombinasi yang mustahil atau kondisi yang tidak memengaruhi keluaran.]

# BAB III • Jalur dan skenario
## 3.5 Basis path testing
Butir 5. Contoh berikut memakai graf parseId pada 3.2. Jalankan ketiga jalur dan lampirkan bukti sebelum menyatakan cakupan jalur tercapai.
| ID | Jalur | Masukan | Harapan | Aktual dan status |
|---|---|---|---|---|
| BP-01 | 1–2–5–6 | "1.5" | null | [isi] |
| BP-02 | 1–2–3–5–6 | "0" | null | [isi] |
| BP-03 | 1–2–3–4–6 | "7" | 7 | [isi] |
## 3.6 Slide-based testing
[Butir 6. Tuliskan definisi dan rujukan slide kuliah, objek yang dipilih, langkah metode, data, harapan, hasil aktual, bukti dan kesimpulan. Sesuaikan setelah klarifikasi istilah.]
## 3.7 Use case scenario dan test case
Butir 7. Ulangi format berikut untuk seluruh use case dalam SRS. Hubungkan setiap alur utama, alternatif dan pengecualian dengan kasus uji yang relevan.
## UC-01 • Menyelesaikan habit
Aktor adalah pengguna yang sudah login. Prasyaratnya adalah pengguna memiliki habit yang belum selesai hari ini. Pemicu terjadi ketika pengguna memilih aksi selesai.
Alur utama. Pengguna memilih habit, sistem memeriksa kepemilikan dan status, lalu menyimpan penyelesaian dan memberikan hadiah. Kondisi akhir adalah habit selesai dan hadiah tercatat satu kali.
Alur alternatif. Permintaan kedua untuk habit yang sama pada hari yang sama ditolak. Nilai EXP dan gems tidak berubah.
| ID | Kondisi dan langkah | Hasil yang diharapkan | Aktual dan bukti |
|---|---|---|---|
| TC-01 | Selesaikan habit pertama hari ini | HTTP 200, hadiah 50 EXP dan 30 gems | [isi] |
| TC-02 | Ulangi TC-01 pada hari yang sama | HTTP 400, tanpa tambahan hadiah | [isi] |
[Periksa juga autentikasi, dashboard, pengelolaan habit, aktivitas, peringkat, profil, gacha, inventaris, toko dan admin sesuai lingkup SRS.]

# BAB IV • Pengujian otomatis dengan k6
## 4.1 Tujuan dan konfigurasi
Gambit diuji pada https://habit-daily-quest-phi.vercel.app pada 16 Desember 2026. Pengujian berakhir pukul 21.11.40 WIB. Eksekusi berlangsung 66,33 detik. Dari folder automation-tests, perintah yang digunakan adalah k6 run live.js.
Tahap pertama menggunakan 1 pengguna virtual (VU). Tahap kedua dimulai pada detik ke-45 dengan 3 VU. Setiap VU menjalankan 5 iterasi berisi 4 GET dengan jeda 1 detik setelah setiap permintaan. Jumlah permintaan adalah (1 + 3) × 5 × 4 = 80.
## 4.2 Pemeriksaan fungsi dan kriteria
| ID | Rute GET | Hasil yang diperiksa |
|---|---|---|
| K6-01 | / | HTTP 200, HTML memuat Gambit dan elemen root |
| K6-02 | /api/health/db | HTTP 200, status connected |
| K6-03 | /api/banner/limited-status | HTTP 200, isi banner sesuai status aktif |
| K6-04 | /api/dashboard | HTTP 401, pesan sesi tidak ditemukan untuk tamu |
Kriteria yang digunakan skrip untuk setiap kombinasi rute dan beban adalah sampel lengkap, seluruh pemeriksaan fungsi lulus, galat status HTTP di bawah 1% dan p95 di bawah 1.000 ms. Angka tersebut merupakan target pengujian kelompok dan perlu diselaraskan dengan SRS. Respons 401 pada K6-04 dihitung sesuai harapan.
## 4.3 Hasil pengukuran
Tabel 4.1. Durasi HTTP dalam milidetik. Setiap rute memiliki 5 sampel pada 1 VU dan 15 sampel pada 3 VU.
| ID | Rerata 1 VU | p95 1 VU | Rerata 3 VU | p95 3 VU |
|---|---|---|---|---|
| K6-01 | 39,24 | 52,71 | 36,84 | 56,32 |
| K6-02 | 242,87 | 802,80 | 75,56 | 150,75 |
| K6-03 | 63,17 | 70,24 | 77,24 | 128,95 |
| K6-04 | 68,90 | 106,01 | 53,89 | 97,13 |
Seluruh 80 pemeriksaan lulus. Tidak ada status HTTP di luar ekspektasi. Delapan kombinasi rute dan beban memenuhi seluruh kriteria. Sumber angka adalah automation-tests/hasil-live.json.

# BAB IV • Pembahasan hasil
## 4.4 Interpretasi dan batasan
Persentil ke-95 (p95) menggambarkan waktu respons di sekitar batas 95% sampel tercepat. Nilai p95 tertinggi terjadi pada pemeriksaan koneksi basis data saat 1 VU, yaitu 802,80 ms. Nilainya turun menjadi 150,75 ms pada 3 VU. Pengukuran ini mencakup perjalanan permintaan HTTP sampai respons diterima sehingga tidak dapat dipakai untuk menentukan durasi kueri SQL secara terpisah.
Pada rute banner, p95 meningkat dari 70,24 ms menjadi 128,95 ms. Keduanya masih di bawah batas 1.000 ms. Sampel yang kecil dan urutan tahap yang tetap membuat pengaruh beban sulit dipisahkan dari kondisi jaringan, cache atau inisialisasi layanan.
Rata-rata laju permintaan selama seluruh eksekusi adalah 1,21 permintaan per detik. Angka ini dipengaruhi jeda antarpermintaan dan waktu tunggu sebelum tahap kedua. Kapasitas maksimum server belum diukur.
Uji HTTP ini mencakup rute publik dan penolakan akses tamu. Proses login, penyelesaian quest, gacha dan tampilan interaktif di browser belum terukur dalam eksekusi k6 tersebut.
## 4.5 Bukti dan pengujian lanjutan
[Gambar 4.1. Tempel tangkapan layar terminal atau ringkasan hasil asli. Cantumkan tanggal dan nama berkas bukti.]
[Gambar 4.2. Buat grafik batang berkelompok dari Tabel 4.1 dengan rute pada sumbu X, p95 dalam ms pada sumbu Y dan seri 1 VU serta 3 VU.]
Ulangi pengukuran pada waktu berbeda dengan konfigurasi yang sama. Gunakan lingkungan uji dan akun khusus untuk mengukur alur transaksi yang mengubah data.

# BAB V • Penutup
## 5.1 Kesimpulan
[Jawab setiap rumusan masalah berdasarkan bukti. Pisahkan jumlah kasus uji unik dari jumlah eksekusi berulang. Cantumkan kegagalan dan bagian yang belum diuji.]
Pada pengujian HTTP dengan k6, empat skenario pada dua tingkat beban ringan memenuhi kriteria yang ditetapkan. Hasil tersebut terbatas pada rute dan kondisi yang diukur.
## 5.2 Rekomendasi
[Urutkan perbaikan berdasarkan dampak temuan. Cantumkan modul yang perlu diuji ulang, penanggung jawab, serta indikator keberhasilan.]
## Daftar pustaka
[Cantumkan materi kuliah, dokumentasi alat yang benar-benar digunakan, dan sumber teori dengan gaya sitasi yang konsisten. Tambahkan versi kode dan tanggal akses.]
## Lampiran
A. [Kode fungsi, kode pengujian dan CFG beresolusi penuh]
B. [Tabel BVA, aturan keputusan dan jalur independen]
C. [Matriks seluruh kebutuhan, use case, kasus uji dan bukti PDHUPL]
D. [Skrip live.js, hasil-live.md, hasil-live.json dan tangkapan layar]
E. [Daftar temuan dan bukti pengujian ulang jika tersedia]
