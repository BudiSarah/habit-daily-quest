# Spesifikasi Kebutuhan Perangkat Lunak
## Software Requirements Specification (SRS)
GAMBIT   /   HABIT DAILY QUEST
[Logo perguruan tinggi]
Tugas Besar PPPL • Kelompok [XX] • Kelas [kelas]
| Nama anggota | NIM | Tanggung jawab |
|---|---|---|
| [Ketua] | [NIM] | [Bagian] |
| [Anggota] | [NIM] | [Bagian] |
| [Anggota] | [NIM] | [Bagian] |
Dosen pengampu [nama dan gelar]
[Program studi] • [Fakultas]
[Universitas] • [Tahun akademik]
Draf 0.1   /   [Tanggal revisi]

# Kendali dokumen
## Riwayat perubahan
| Versi | Tanggal | Penyusun | Perubahan |
|---|---|---|---|
| 0.1 | [Tanggal] | [Nama] | Draf awal berdasarkan kode Gambit |
| 1.0 | [Tanggal] | [Nama] | [Isi setelah peninjauan] |
## Persetujuan
[Cantumkan nama peninjau, tanggal dan status persetujuan sesuai kesepakatan kelompok.]
## Daftar isi
[Di Word, pilih References → Table of Contents → Automatic Table. Perbarui setelah semua perubahan selesai.]
## Petunjuk penyuntingan
[Hapus bagian petunjuk ini sebelum dikumpulkan. Ganti seluruh isian dalam kurung siku. Verifikasi aturan terhadap versi yang disepakati kelompok. Lengkapi ilustrasi yang diminta dan selesaikan keputusan terbuka di Lampiran A.]
[Gunakan ID FR untuk kebutuhan fungsional, NFR untuk kualitas layanan, BR untuk aturan bisnis, dan UC untuk use case. Pertahankan ID yang sama pada laporan PPPL dan PDHUPL. Simpan hasil aktual pengujian dalam kedua laporan tersebut.]
[Ekspor sebagai SRS_KelompokXX.pdf dengan nomor kelompok dari ketua kelas.]

# BAB I • Pendahuluan
## 1.1 Tujuan dokumen
Dokumen ini menetapkan perilaku dan kualitas layanan yang diharapkan dari Gambit. Kelompok pengembang menggunakan spesifikasi ini sebagai acuan implementasi. Penguji menggunakannya untuk menentukan kondisi penerimaan setiap fitur.
## 1.2 Latar belakang
Pengguna yang membangun kebiasaan memerlukan cara untuk mencatat target harian dan melihat kemajuan. Gambit menyajikan kebiasaan sebagai quest harian. Pengguna memperoleh poin pengalaman dan mata uang virtual ketika menyelesaikan quest.
## 1.3 Ruang lingkup
Gambit mencakup akun pengguna, pengelolaan habit, progres harian, peringkat, profil pemain, hadiah virtual, koleksi kosmetik, toko serta pengelolaan banner. Transaksi uang nyata dan aplikasi seluler native berada di luar cakupan draf ini.
## 1.4 Istilah dan singkatan
| Istilah | Arti dalam Gambit |
|---|---|
| Habit atau quest | Kebiasaan yang dapat ditandai selesai setiap hari. |
| EXP | Poin pengalaman untuk menaikkan level pemain. |
| Gems | Mata uang virtual untuk melakukan undian gacha. |
| Shards | Mata uang dari item duplikat yang dapat digunakan di toko. |
| Banner | Pilihan undian standar atau terbatas dengan kelompok hadiah tertentu. |
| Pity | Penghitung undian untuk menjamin hadiah tingkat tertinggi pada batas tertentu. |
| Streak | Jumlah hari berturut-turut yang tercatat untuk suatu kebiasaan. |
## 1.5 Acuan
[Cantumkan versi atau commit proyek, tanggal peninjauan, instruksi dosen dan keputusan kelompok.] Acuan teknis draf ini meliputi README.md, server/server.js, server/routes/auth.js, server/auth/validation.js dan server/db/migrations/001_initial_schema.sql.

# BAB II • Gambaran umum sistem
## 2.1 Perspektif produk
Pengguna mengakses Gambit melalui peramban. Antarmuka React mengirim permintaan ke API Express. Backend memeriksa sesi dan hak akses, menerapkan aturan bisnis, serta menyimpan perubahan pada PostgreSQL.
## 2.2 Aktor dan hak akses
| Aktor | Tujuan dan batasan |
|---|---|
| Tamu | Membuka halaman awal, mendaftar, masuk, meminta pemulihan akun dan memeriksa status banner. Akses data pribadi memerlukan sesi. |
| Pemain | Mengelola habit miliknya, melihat progres dan profil publik, melakukan undian serta menggunakan toko dan inventaris. |
| Administrator | Mengelola banner melalui fungsi khusus admin. Permintaan pemain biasa untuk fungsi tersebut harus ditolak. |
## 2.3 Alur penggunaan utama
Pemain masuk → membuka dashboard → membuat habit → menyelesaikan habit → menerima EXP dan gems → memeriksa progres. Pemain dapat menggunakan gems untuk mendapatkan item kosmetik dan memasang item yang dimiliki.
[Gambar 2.1. Tambahkan diagram use case UML dengan batas sistem Gambit. Hubungkan aktor ke UC-01 sampai UC-09 sesuai tabel pada Bab V.]
## 2.4 Lingkungan operasi dan batasan
| Komponen | Lingkungan proyek |
|---|---|
| Klien | Peramban web, React dan Vite |
| Server | Node.js dan Express, API HTTP dengan data JSON |
| Penyimpanan | PostgreSQL 14 atau lebih baru sesuai README |
| Aplikasi web | https://habit-daily-quest-phi.vercel.app/ |
## 2.5 Asumsi dan ketergantungan
Pengguna memiliki koneksi internet dan mengizinkan cookie sesi. Akses fitur pribadi bergantung pada layanan autentikasi dan basis data. Pemulihan akun melalui email memerlukan layanan pengiriman yang berfungsi. Lihat keputusan terbuka di Lampiran A.

# BAB III • Kebutuhan fungsional
## 3.1 Habit dan aktivitas
| ID | Sistem harus dapat | Kriteria penerimaan |
|---|---|---|
| FR-01 | Mencatat penyelesaian habit milik pemain satu kali per hari. | Penyelesaian pertama memperbarui status, aktivitas dan hadiah. Permintaan ulang hari itu ditolak tanpa tambahan hadiah. |
| FR-03 | Menambah habit pada daftar pribadi. | Nama sesuai BR-02 disimpan di urutan akhir. Masukan tidak valid tidak menghasilkan habit baru. |
| FR-04 | Menyimpan urutan habit yang diubah pemain. | Saat daftar dibuka kembali, urutan sesuai pilihan terakhir dan daftar pemain lain tidak berubah. |
| FR-05 | Menghapus habit milik pemain. | Habit yang dihapus tidak muncul lagi. Pemain tidak dapat menghapus habit milik orang lain. |
| FR-06 | Memulai siklus habit harian berikutnya. | Saat memasuki hari baru, habit yang telah selesai kembali tersedia tanpa menghapus definisi habit. |
| FR-07 | Menampilkan aktivitas harian yang tersimpan. | Setiap entri menunjukkan tanggal dan tingkat aktivitas sesuai BR-05. |
## 3.2 Akun dan autentikasi
| ID | Sistem harus dapat | Kriteria penerimaan |
|---|---|---|
| FR-02 | Memvalidasi nama pengguna dan memeriksa ketersediaannya. | Format mengikuti BR-01. Nama yang telah digunakan tidak dapat didaftarkan kembali. |
| FR-08 | Mendaftarkan akun dengan email, nama pengguna dan kata sandi. | Data valid dan unik menghasilkan akun. Email duplikat atau kata sandi terlalu pendek ditolak. |
| FR-09 | Mengautentikasi pemain melalui email atau nama pengguna dan kata sandi. | Kredensial benar pada akun aktif menghasilkan sesi. Kredensial salah tidak memberikan akses. |
| FR-10 | Memperbarui dan mengakhiri sesi. | Pembaruan mengganti token penyegaran. Setelah logout, token penyegaran sesi tersebut tidak dapat dipakai lagi. |
| FR-11 | Memproses pemulihan kata sandi. | Token sah hanya dapat digunakan sekali. Token kedaluwarsa ditolak. Kanal pengiriman perlu dikonfirmasi di Lampiran A. |

# BAB III • Kebutuhan fungsional lanjutan
## 3.3 Dashboard dan komunitas
| ID | Sistem harus dapat | Kriteria penerimaan |
|---|---|---|
| FR-12 | Menampilkan dashboard pribadi kepada pemilik sesi. | Pemain melihat habit, level, EXP, gems dan koleksinya. Akses tanpa sesi ke API dashboard menghasilkan HTTP 401. |
| FR-13 | Menampilkan peringkat berdasarkan level atau streak. | Pemain dapat mencari nama pengguna dan berpindah halaman. Peringkat level mengutamakan level tertinggi lalu EXP tertinggi. |
| FR-14 | Menampilkan profil publik pemain. | Profil memuat identitas publik dan ringkasan progres tanpa hash kata sandi atau token sesi. |
## 3.4 Hadiah, koleksi dan toko
| ID | Sistem harus dapat | Kriteria penerimaan |
|---|---|---|
| FR-15 | Menampilkan status banner terbatas. | Jika aktif, tampil nama dan sisa waktu positif. Jika tidak aktif, tidak ada banner saat ini. |
| FR-16 | Memproses satu undian dengan gems. | Saldo cukup menghasilkan satu item, potongan 50 gems dan catatan undian. Saldo kurang ditolak tanpa potongan. |
| FR-17 | Memproses kepemilikan item hasil undian. | Item baru masuk inventaris. Item duplikat menghasilkan shards sesuai BR-07. |
| FR-18 | Memasang dan melepas kosmetik. | Hanya item yang dimiliki dapat dipasang. Melepas kosmetik tidak menghapus kepemilikannya. |
| FR-19 | Menampilkan katalog dan menukar shards dengan item. | Item tersedia dan belum dimiliki dapat ditukar jika saldo cukup. Penolakan tidak mengubah saldo. |
| FR-20 | Memproses pembelian tiket atau pelindung streak. | Tiket memicu satu undian standar. Pelindung menambah jumlah pelindung satu unit. Harga mengikuti BR-08. |
## 3.5 Administrasi
| ID | Sistem harus dapat | Kriteria penerimaan |
|---|---|---|
| FR-21 | Mengizinkan admin membuat dan melihat daftar banner. | Data mengikuti BR-09. Pemain terautentikasi tanpa peran admin menerima HTTP 403. |

# BAB IV • Aturan bisnis dan data
## 4.1 Aturan bisnis
| ID | Ketentuan |
|---|---|
| BR-01 | Nama pengguna terdiri atas 3–50 huruf Latin A–Z atau a–z, angka atau garis bawah setelah spasi luar dibuang. Kata sandi minimal 8 karakter. |
| BR-02 | Nama habit setelah spasi luar dibuang memiliki panjang 1–255 karakter. |
| BR-03 | Sebelum pemberian hadiah, jika 0–4 habit masih berstatus selesai hari ini, hadiah 50 EXP dan 30 gems. Untuk 5–9 habit, hadiah 25 EXP dan 15 gems. Untuk 10 atau lebih, hadiah 5 EXP dan 3 gems. |
| BR-04 | Setiap 100 EXP menaikkan level satu tingkat. Sisa EXP tetap tersimpan. |
| BR-05 | Tingkat aktivitas 0, 1, 2, 3 dan 4 masing-masing mewakili 0, 1–2, 3–4, 5–9 dan minimal 10 penyelesaian harian. |
| BR-06 | Biaya satu undian adalah 50 gems. Penghitung pity standar dan terbatas dipisah. Jika 19 undian berturut-turut belum menghasilkan SSR, undian ke-20 menjamin SSR. Saat memperoleh SSR, penghitung terkait kembali ke nol. |
| BR-07 | Item duplikat tingkat R menghasilkan 5 shards, SR 15 shards dan SSR 50 shards. |
| BR-08 | Harga tiket undian standar adalah 60 shards dan pelindung streak 120 shards. |
| BR-09 | Banner memerlukan nama, ID item unggulan, tanggal mulai valid dan durasi bilangan bulat positif dalam hari. Banner aktif sejak waktu mulai hingga sebelum waktu akhir jika status aktif diizinkan. |
## 4.2 Entitas dan hubungan
Satu akun pengguna (users) dapat memiliki banyak habit (habits), catatan aktivitas (daily_activity), item (inventory), riwayat undian (gacha_history), sesi (auth_sessions) dan token pemulihan (password_reset_tokens). Jadwal banner tersimpan di limited_banners.
[Gambar 4.1. Tambahkan ERD dari migrasi basis data. Tandai kunci utama, kunci asing serta keunikan pasangan pengguna dan item dalam inventaris.]

# BAB V • Skenario penggunaan
## 5.1 Indeks use case
| ID | Aktor dan tujuan | Kebutuhan terkait |
|---|---|---|
| UC-01 | Pemain menyelesaikan habit | FR-01, FR-06, FR-07 |
| UC-02 | Tamu mendaftarkan akun | FR-02, FR-08 |
| UC-03 | Pengguna masuk, keluar atau memulihkan akun | FR-09, FR-10, FR-11 |
| UC-04 | Pemain menambah, mengurutkan dan menghapus habit | FR-03, FR-04, FR-05 |
| UC-05 | Pemain melihat dashboard, aktivitas dan profil | FR-07, FR-12, FR-14 |
| UC-06 | Pemain melihat peringkat | FR-13 |
| UC-07 | Pengguna melihat banner dan pemain melakukan undian | FR-15, FR-16, FR-17 |
| UC-08 | Pemain mengelola koleksi dan berbelanja | FR-18, FR-19, FR-20 |
| UC-09 | Administrator mengelola banner | FR-21 |
## 5.2 Contoh lengkap UC-01
| Unsur | Deskripsi |
|---|---|
| Tujuan | Mencatat penyelesaian satu habit hari ini dan memperoleh hadiah yang sesuai. |
| Prasyarat | Pemain sudah masuk dan memiliki habit yang belum diselesaikan hari ini. |
| Pemicu | Pemain memilih tindakan selesai pada salah satu habit. |
| Alur utama | 1. Sistem memeriksa sesi, pemilik dan status habit. 2. Sistem menentukan hadiah berdasarkan BR-03. 3. Sistem menyimpan status, aktivitas dan progres. 4. Pemain melihat status baru dan hadiah. |
| Alur alternatif | Jika habit telah selesai hari ini, sistem menolak pengulangan. Bila habit tidak ditemukan atau bukan milik pemain, sistem tidak memproses perubahan. |
| Pascakondisi | Pada keberhasilan, aktivitas bertambah satu dan hadiah tercatat sekali. Pada penolakan, hadiah tidak berubah. |
[Salin tabel 5.2 untuk UC-02 hingga UC-09. Pisahkan alur yang memiliki prasyarat berbeda bila diperlukan. Gunakan nomor yang konsisten di PDHUPL.]

# BAB VI • Antarmuka dan kebutuhan nonfungsional
## 6.1 Antarmuka pengguna
| Halaman atau komponen | Informasi dan aksi yang diperlukan |
|---|---|
| Autentikasi | Formulir pendaftaran, login dan pesan validasi. |
| Dashboard | Ringkasan profil, progres, daftar quest, kontrol penambahan dan penyelesaian. |
| Riwayat dan peringkat | Visualisasi aktivitas, pilihan peringkat, pencarian dan detail pemain. |
| Gacha dan toko | Saldo, harga, status banner, hasil undian dan koleksi kosmetik. |
[Tambahkan tangkapan layar antarmuka atau rancangan layar berlabel. Hindari menampilkan kredensial atau data pribadi.]
## 6.2 Antarmuka eksternal
Antarmuka web menggunakan API dengan awalan /api. Contoh operasi meliputi POST /api/auth/login, GET /api/dashboard, POST /api/habits dan POST /api/habits/:id/complete. API mengirimkan respons JSON. Sistem mengakses PostgreSQL melalui backend.
## 6.3 Kriteria kualitas
| ID | Kebutuhan | Ukuran penerimaan |
|---|---|---|
| NFR-01 | Waktu respons HTTP pada beban ringan [usulan] | p95 di bawah 1.000 ms per rute pada 1 dan 3 pengguna virtual, masing-masing 5 putaran. |
| NFR-02 | Keandalan respons [usulan] | Kurang dari 1% status HTTP di luar harapan per rute dan tingkat beban. Penolakan tamu yang sesuai aturan dihitung benar. |
| NFR-03 | Kerahasiaan akun | Respons profil tidak memuat hash kata sandi atau token. Cookie sesi menggunakan HttpOnly. |
| NFR-04 | Konsistensi transaksi | Jika transaksi undian gagal, saldo, inventaris dan riwayat tidak boleh berubah sebagian. |
Rute pengukuran NFR-01 dan NFR-02 adalah halaman awal, status koneksi basis data, status banner dan akses dashboard tanpa sesi. Gunakan satu detik jeda setelah setiap GET. Target kinerja ini berasal dari rancangan pengujian k6 dan memerlukan persetujuan kelompok.

# Lampiran A • Peninjauan kebutuhan
## A.1 Keputusan yang masih terbuka
| Topik | Hal yang perlu disepakati |
|---|---|
| Pergantian hari | [Tetapkan zona waktu dan batas hari untuk FR-06. Kode menggunakan tanggal UTC dan tanggal basis data.] |
| Penyimpanan aktivitas | [Tentukan masa simpan FR-07. Proses reset di server/server.js menghapus aktivitas sebelum hari berjalan. Tinjau dampaknya pada tampilan riwayat.] |
| Pemulihan akun | [Tentukan kanal pengiriman FR-11. Modul server/auth/mail.js belum menghubungkan pengiriman email sungguhan.] |
| Target performa | [Setujui atau revisi target dan profil beban NFR-01 serta NFR-02 sebelum menetapkan versi final.] |
## A.2 Contoh keterlacakan antardokumen
| SRS | Perilaku yang harus diperiksa | Rujukan PDHUPL |
|---|---|---|
| FR-01, BR-03 | Hadiah sesuai tingkat aktivitas dan tidak diberikan dua kali | TC-01 dan TC-02 |
| FR-02, BR-01 | Batas panjang dan karakter nama pengguna | [ID kasus validasi] |
| FR-12 | Dashboard menolak tamu tanpa sesi | K6-04 |
| FR-15 | Status dan isi banner konsisten | K6-03 |
| NFR-01, NFR-02 | Waktu dan status respons pada kedua tingkat beban | K6-01 hingga K6-04 |
## A.3 Pemeriksaan sebelum pengumpulan
[Pastikan semua kebutuhan memiliki kriteria yang bisa diamati, cakupan telah disetujui, setiap ID terhubung ke kasus uji, dan tidak ada isian sementara yang tertinggal. Lengkapi riwayat revisi dan perbarui daftar isi.]
