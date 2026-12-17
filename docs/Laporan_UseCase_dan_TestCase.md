# Laporan Analisis Sistem, Use Case Scenario, dan Test Case
## Aplikasi: Gambit (Habit Daily Quest)

Dokumen ini disusun sebagai bagian dari **Laporan Tugas Besar Pengujian dan Pemeliharaan Perangkat Lunak (PPPL)** berdasarkan hasil analisis menyeluruh terhadap *codebase* aplikasi **Gambit** (*Habit Daily Quest*).

---

## TAHAP 1: Analisis Sistem & Pemetaan Fitur

### 1.1 Ringkasan Arsitektur & Struktur Proyek
**Gambit** adalah aplikasi web *habit tracker* berbasis gamifikasi (*gamified habit tracker*) yang mengubah kebiasaan harian pengguna menjadi *Daily Quest*. Penyelesaian *quest* memberikan *Experience Points* (EXP) untuk menaikkan level serta mata uang *Gems* yang dapat digunakan untuk melakukan *gacha pull* kosmetik. Item duplikat dari *gacha* dikonversi menjadi *Shards* yang dapat ditukarkan di *Shop*.

Secara teknis, proyek ini dibangun dengan arsitektur *client-server*:
- **Frontend (`client/`)**: React (Vite), Tailwind CSS, `react-activity-calendar` (heatmap aktivitas), dan `html-to-image` (ekspor *Player Card* ke PNG).
- **Backend (`server/`)**: Node.js dengan *framework* Express (`server/server.js`, `server/routes/auth.js`), autentikasi berbasis *HTTP-only cookie* JWT *access token* (`gambit_access_token`) dan rotasi *refresh token* (`gambit_refresh_token`), *hashing* kata sandi menggunakan `bcryptjs`, pembatasan laju (*rate limiting*) dengan `express-rate-limit`, serta proteksi CORS dan *Origin-check* untuk mitigasi CSRF.
- **Database (`server/db/`)**: PostgreSQL 14+ dengan skema pada `server/db/migrations/001_initial_schema.sql` yang terdiri atas 8 tabel utama: `users`, `habits`, `inventory`, `gacha_history`, `daily_activity`, `limited_banners`, `auth_sessions`, dan `password_reset_tokens`.

### 1.2 Identifikasi Aktor (Role Pengguna)
Berdasarkan analisis pada skema basis data (`users.role`), *middleware* autentikasi (`server/auth/middleware.js`), dan pengecekan otorisasi pada *endpoint* (`server/server.js`), terdapat 3 (tiga) aktor dalam sistem:
1. **Guest (Pengguna Belum Terautentikasi)**: Pengguna yang belum memiliki sesi aktif. Dapat mengakses halaman *Login*, *Registrasi*, *Lupa Password*, *Reset Password*, halaman *Database Status* (`/db-status`), serta *endpoint* publik (`/api/auth/check-username`, `/api/banner/limited-status`, `/api/health/db`).
2. **Player (Pengguna Terautentikasi, `role = 'player'`)**: Aktor utama sistem yang telah masuk (*login*). Memiliki akses penuh terhadap manajemen *Daily Quest*, *Activity Heatmap*, *Leaderboard*, *Gacha*, *Inventory*, *Item Index*, *Shop*, dan *Player Card (Showcase)*.
3. **Admin (`role = 'admin'`)**: Pengguna terautentikasi dengan hak akses administratif khusus untuk membuat dan melihat daftar *Limited Banner* (`/api/admin/banner/create` dan `/api/admin/banners`).

### 1.3 Pemetaan Fitur Fungsional & Batasan Validasi Input

| No | Modul | Fitur / Endpoint | Validasi Input & Aturan Bisnis (Berdasarkan Kode) |
| :--- | :--- | :--- | :--- |
| 1 | Autentikasi | Registrasi (`POST /api/auth/register`, `GET /api/auth/check-username`) | `email`, `password`, `username` wajib diisi (`400`); format `email` sesuai regex `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` (`400`); `username` sesuai `/^[A-Za-z0-9_]{3,50}$/` (`400`); `password` minimal 8 karakter (`400`); `email` & `username` unik (`409`); *rate limit* 3x/jam/IP (`429`). |
| 2 | Autentikasi | Login (`POST /api/auth/login`) | `identifier` (email/username) dan `password` wajib diisi (`400`); pesan error generik jika gagal (`400`); akun terkunci (*lockout*) setelah 5x gagal login selama 15 menit (`423`); *rate limit* 30x/15 menit (`429`). |
| 3 | Autentikasi | Sesi, Refresh Token & Logout (`GET /api/auth/me`, `POST /api/auth/refresh`, `POST /api/auth/logout`) | Cookie `gambit_access_token` dan `gambit_refresh_token` wajib valid (`401`); penggunaan ulang *refresh token* yang telah di-*revoke* membatalkan seluruh sesi aktif user (`401`); logout mencabut sesi di `auth_sessions` dan menghapus cookie. |
| 4 | Autentikasi | Lupa & Reset Password (`POST /api/auth/forgot-password`, `POST /api/auth/reset-password`) | *Forgot password* selalu merespons generik (anti-enumerasi), *rate limit* 20x/15 menit (`429`). *Reset password* mewajibkan `token` & `newPassword` (`400`), `newPassword` minimal 8 karakter (`400`), konfirmasi password cocok di UI, token belum terpakai dan belum kedaluwarsa (`400`). |
| 5 | Daily Quest | Dashboard & Daftar Quest (`GET /api/dashboard`) | Memerlukan sesi valid (`401`); menjalankan *reset* harian otomatis (`resetDailyQuestsIfNeeded`) jika `last_reset_date` berbeda dengan tanggal UTC hari ini; mendukung pencarian & filter status (`all`, `active`, `completed`) di UI. |
| 6 | Daily Quest | Tambah Quest (`POST /api/habits`) | `name` wajib diisi dan tidak kosong setelah `trim()` (`400`); panjang maksimal 255 karakter (`400`); `sort_order` diisi otomatis `MAX(sort_order) + 1`. |
| 7 | Daily Quest | Selesaikan Quest (`POST /api/habits/:id/complete`) | `id` harus integer positif (`400`); quest harus ada & milik user (`404`); quest belum berstatus selesai hari ini (`400`). *Reward* bertingkat: quest ke-1 s.d. 5 (+50 EXP, +30 Gems), ke-6 s.d. 10 (+25 EXP, +15 Gems), ke-11+ (+5 EXP, +3 Gems). *Level up* setiap 100 EXP. |
| 8 | Daily Quest | Urutkan Quest (`POST /api/habits/reorder`) | `habitIds` wajib berupa *array* (`400`); pembaruan `sort_order` dilakukan dalam transaksi basis data. |
| 9 | Daily Quest | Hapus Quest (`DELETE /api/habits/:id`) | `id` harus integer positif (`400`); quest harus ada & milik user (`404`); konfirmasi penghapusan di UI (`window.confirm`). |
| 10 | Gacha | Status Banner & Gacha Pull (`GET /api/banner/limited-status`, `POST /api/gacha/pull`) | Biaya 1x pull = 50 Gems (`400` jika Gems < 50); *rate limit* 50x/menit (`429`); *Hard Pity* pada pull ke-20 (atau peluang 5%); sistem 50/50 & `limited_guaranteed` pada *Limited Banner*; duplikat dikonversi menjadi Shards (`R: 5`, `SR: 15`, `SSR: 50`). |
| 11 | Inventory | Equip/Unequip Kosmetik & Item Index (`POST /api/gacha/equip`, `POST /api/gacha/unequip`) | `itemId` wajib berupa string tidak kosong (`400`); untuk *equip*, item harus dimiliki user pada tabel `inventory` (`400`); *unequip* mengosongkan kolom kosmetik terkait (`NULL`). |
| 12 | Shop | Katalog, Redeem Kosmetik, Ticket & Shield (`GET /api/shop/items`, `POST /api/shop/redeem`, `POST /api/shop/buy-ticket`, `POST /api/shop/buy-shield`) | *Redeem*: `itemId` valid, tersedia di shop (bukan *limited*), belum dimiliki, dan `shards` mencukupi (`400`). *Buy Ticket*: harga 60 Shards, memicu 1x *pull* standar (`400` jika kurang). *Buy Shield*: harga 120 Shards, menambah `streak_shield + 1` (`400` jika kurang). |
| 13 | Analitik & Sosial | Activity Heatmap (`GET /api/activity-history`) | Memerlukan sesi valid (`401`); mengelompokkan level intensitas (0–4) berdasarkan `completed_count` harian; tampilan mingguan, bulanan, dan tahunan. |
| 14 | Analitik & Sosial | Leaderboard & Player Card (`GET /api/leaderboard/level`, `GET /api/leaderboard/streak`, `GET /api/players/:id/profile`) | Mendukung pagination (`page >= 1`, `limit` 1–50) dan pencarian `search`; profil pemain memvalidasi `id` integer positif (`400`) dan keberadaan pemain (`404`); ekspor PNG & salin UID di UI. |
| 15 | Admin & Sistem | Manajemen Banner & Cek DB (`POST /api/admin/banner/create`, `GET /api/admin/banners`, `GET /api/health/db`) | Endpoint admin wajib `role === 'admin'` (`403` jika bukan admin); pembuatan banner memvalidasi `name`, `rateUpItemId`, `startDate` valid, dan `durationDays` integer > 0 (`400`). Health check mengembalikan `200` atau `503`. |

---

## TAHAP 2: Penyusunan Use Case Scenario

### UC-01 - Registrasi Akun Pengguna Baru
- **ID & Nama Use Case:** UC-01 - Registrasi Akun Pengguna Baru
- **Aktor:** Guest
- **Deskripsi Singkat:** Pengguna baru mendaftarkan akun menggunakan *username*, *email*, dan *password* agar dapat mengakses aplikasi Gambit.
- **Pre-condition (Kondisi Awal):** Pengguna berada pada halaman Registrasi dan belum memiliki sesi login aktif.
- **Post-condition (Kondisi Akhir):** Akun pengguna baru tersimpan di tabel `users` dengan *password* ter-hash, sesi dibuat di `auth_sessions`, *cookie* autentikasi disetel, dan pengguna diarahkan ke halaman utama (*Dashboard*).
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna membuka halaman Registrasi.
  2. Pengguna mengisi field `Username` (3–50 karakter alfanumerik/underscore).
  3. Sistem secara otomatis memeriksa ketersediaan *username* melalui `GET /api/auth/check-username` setelah jeda 500ms dan menampilkan indikator `✓ Username tersedia`.
  4. Pengguna mengisi `Email` dengan format valid dan `Password` minimal 8 karakter.
  5. Pengguna menekan tombol **Continue**.
  6. Sistem memvalidasi seluruh input, melakukan *hashing password*, menyimpan data user ke PostgreSQL, membuat sesi autentikasi, menyetel *cookie* JWT & *refresh token*, dan mengembalikan respons `201 Created`.
  7. Sistem mengarahkan pengguna ke halaman *Dashboard*.
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Field Kosong / Format Tidak Valid):** Jika ada field kosong, format email salah, username tidak sesuai aturan, atau password < 8 karakter, sistem menampilkan pesan error dan mengembalikan status `400 Bad Request`.
  - **A2 (Email atau Username Sudah Terdaftar):** Jika email/username sudah ada di basis data, sistem membatalkan transaksi dan mengembalikan status `409 Conflict` (`Email sudah dipakai!` atau `Username sudah dipakai!`).
  - **A3 (Rate Limit Terlampaui):** Jika IP melebihi batas percobaan registrasi (default 3x/jam), sistem mengembalikan status `429 Too Many Requests`.

---

### UC-02 - Login Pengguna
- **ID & Nama Use Case:** UC-02 - Login Pengguna
- **Aktor:** Guest
- **Deskripsi Singkat:** Pengguna masuk ke dalam sistem menggunakan *email* atau *username* beserta *password*.
- **Pre-condition (Kondisi Awal):** Pengguna telah memiliki akun terdaftar dan berada pada halaman Login.
- **Post-condition (Kondisi Akhir):** *Failed login count* di-reset menjadi 0, `last_login` diperbarui ke tanggal hari ini, sesi baru dibuat di `auth_sessions`, *cookie* autentikasi disetel, dan pengguna masuk ke *Dashboard*.
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna memasukkan *Email* atau *Username* pada field `Email/Username` dan kata sandi pada field `Password`.
  2. Pengguna menekan tombol **Log In**.
  3. Sistem mencari user berdasarkan kolom `email` atau `username`, memastikan akun tidak terkunci (`locked_until`), lalu memverifikasi *password* dengan `bcryptjs`.
  4. Sistem mereset `failed_login_count`, membuat sesi baru, menyetel *cookie* `gambit_access_token` dan `gambit_refresh_token`, lalu mengembalikan status `200 OK` beserta data user yang telah disanitasi.
  5. Pengguna diarahkan ke *Dashboard*.
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Input Kosong):** Jika `identifier` atau `password` kosong, sistem menolak permintaan dengan `400 Bad Request`.
  - **A2 (Kredensial Salah):** Jika user tidak ditemukan atau password salah, sistem menambah `failed_login_count` dan menampilkan pesan generik `"Email/Username atau Password salah."` (`400 Bad Request`).
  - **A3 (Akun Terkunci / Lockout):** Jika gagal login mencapai batas maksimal (default 5 kali) atau `locked_until` masih aktif, sistem mengunci akun selama 15 menit dan mengembalikan status `423 Locked`.

---

### UC-03 - Pembaruan Sesi (Refresh Token) & Logout
- **ID & Nama Use Case:** UC-03 - Pembaruan Sesi (Refresh Token) & Logout
- **Aktor:** Player, Admin
- **Deskripsi Singkat:** Sistem memperbarui *access token* menggunakan *refresh token* secara rotasi, atau pengguna keluar dari aplikasi (*logout*).
- **Pre-condition (Kondisi Awal):** Pengguna memiliki *cookie* sesi aktif (`gambit_refresh_token`).
- **Post-condition (Kondisi Akhir):** Pada *refresh*, token lama di-*revoke* dan diganti token baru. Pada *logout*, sesi aktif dicabut dan *cookie* dihapus.
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna menekan menu dropdown profil lalu memilih **Logout** (atau klien memanggil `POST /api/auth/refresh` saat *access token* kedaluwarsa).
  2. Untuk *refresh*: sistem memverifikasi *hash* `gambit_refresh_token` di `auth_sessions`, membuat sesi baru, menandai sesi lama sebagai *revoked*, dan menyetel *cookie* baru.
  3. Untuk *logout*: sistem menandai sesi terkait sebagai *revoked* pada tabel `auth_sessions` dan menghapus *cookie* autentikasi.
  4. Pengguna dikembalikan ke halaman Login.
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Token Tidak Ada / Tidak Valid / Kedaluwarsa):** Sistem mengembalikan `401 Unauthorized`.
  - **A2 (Refresh Token Reuse Detected):** Jika *refresh token* yang sudah berstatus *revoked* digunakan kembali, sistem mencabut seluruh sesi aktif milik user tersebut dan mengembalikan `401 Unauthorized` (`"Sesi tidak valid."`).

---

### UC-04 - Lupa Password & Reset Password
- **ID & Nama Use Case:** UC-04 - Lupa Password & Reset Password
- **Aktor:** Guest
- **Deskripsi Singkat:** Pengguna meminta tautan *reset password* melalui *email* dan menetapkan kata sandi baru menggunakan token *reset*.
- **Pre-condition (Kondisi Awal):** Pengguna berada pada halaman *Forgot Password* atau membuka tautan `/reset-password?token=...`.
- **Post-condition (Kondisi Akhir):** Kata sandi pengguna diperbarui, token *reset* ditandai terpakai (`used_at`), dan seluruh sesi aktif pengguna dicabut.
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna membuka halaman *Forgot Password*, memasukkan *email* terdaftar, dan menekan **Send Reset Link**.
  2. Sistem membuat token acak, menyimpan *hash* token ke `password_reset_tokens` dengan masa berlaku `PASSWORD_RESET_TTL_SECONDS`, mengirim tautan lewat SMTP (atau log dev), dan menampilkan pesan sukses generik.
  3. Pengguna membuka tautan *reset password*, mengisi `New Password` (minimal 8 karakter) dan `Confirm Password` yang cocok, lalu menekan **Set New Password**.
  4. Sistem memvalidasi token (belum dipakai dan belum kedaluwarsa), memperbarui `password_hash`, menandai token terpakai, mencabut semua `auth_sessions` aktif user, dan mengarahkan pengguna ke halaman Login.
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Email Tidak Terdaftar pada Forgot Password):** Sistem tetap mengembalikan respons sukses generik `200 OK` untuk mencegah enumerasi akun.
  - **A2 (Token Tidak Valid / Kedaluwarsa / Sudah Dipakai):** Sistem menolak permintaan reset dengan status `400 Bad Request`.
  - **A3 (Password Baru < 8 Karakter atau Konfirmasi Tidak Cocok):** Sistem/UI menampilkan pesan validasi dan menolak pengiriman.

---

### UC-05 - Melihat Dashboard, Pencarian, & Filter Daily Quest
- **ID & Nama Use Case:** UC-05 - Melihat Dashboard, Pencarian, & Filter Daily Quest
- **Aktor:** Player, Admin
- **Deskripsi Singkat:** Pengguna melihat ringkasan profil, mata uang (*Gems* & *Shards*), serta daftar *Daily Quest* beserta fitur pencarian dan filter status.
- **Pre-condition (Kondisi Awal):** Pengguna telah terautentikasi.
- **Post-condition (Kondisi Akhir):** Data pengguna, inventaris, peringkat, dan daftar *quest* ditampilkan; apabila berganti hari (UTC), status `is_completed` *quest* di-reset otomatis.
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna membuka aplikasi atau tab **Quests**.
  2. Sistem memanggil `GET /api/dashboard`, memeriksa `last_reset_date` terhadap tanggal UTC hari ini, dan mereset *quest* harian jika diperlukan.
  3. Sistem menampilkan daftar *Daily Quest* milik pengguna.
  4. Pengguna dapat mengetik kata kunci pada kolom pencarian atau memilih tab filter (`All`, `Active`, `Completed`) untuk menyaring daftar *quest*.
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Sesi Tidak Valid / Kedaluwarsa):** Sistem mengembalikan `401 Unauthorized` dan mengarahkan pengguna kembali ke halaman Login.

---

### UC-06 - Menambah Daily Quest Baru
- **ID & Nama Use Case:** UC-06 - Menambah Daily Quest Baru
- **Aktor:** Player, Admin
- **Deskripsi Singkat:** Pengguna menambahkan kebiasaan harian (*Daily Quest*) baru ke dalam daftar *quest*.
- **Pre-condition (Kondisi Awal):** Pengguna terautentikasi dan berada pada tab **Quests**.
- **Post-condition (Kondisi Akhir):** *Quest* baru tersimpan di tabel `habits` dengan `is_completed = false`, `streak = 0`, dan `sort_order` di posisi paling akhir.
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna mengetikkan nama *quest* pada kolom input tambah *quest*.
  2. Pengguna menekan tombol **Add** (atau menekan *Enter*).
  3. Sistem melakukan *optimistic update* pada UI dan mengirim permintaan `POST /api/habits`.
  4. Backend memvalidasi nama *quest* (tidak kosong dan maksimal 255 karakter), menyimpan ke basis data, lalu mengembalikan daftar *quest* terbaru (`200 OK`).
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Nama Quest Kosong):** Jika input hanya spasi atau kosong, UI tidak mengirim permintaan dan backend mengembalikan `400 Bad Request` (`"Habit name cannot be empty!"`).
  - **A2 (Nama Quest Melebihi 255 Karakter):** Backend menolak dengan `400 Bad Request` (`"Nama habit maksimal 255 karakter!"`) dan UI membatalkan *optimistic update*.

---

### UC-07 - Menyelesaikan Daily Quest (Complete Habit)
- **ID & Nama Use Case:** UC-07 - Menyelesaikan Daily Quest
- **Aktor:** Player, Admin
- **Deskripsi Singkat:** Pengguna menandai suatu *Daily Quest* sebagai selesai untuk hari ini guna memperoleh EXP dan *Gems*.
- **Pre-condition (Kondisi Awal):** Pengguna terautentikasi dan memiliki minimal satu *quest* yang berstatus belum selesai (`is_completed = false`).
- **Post-condition (Kondisi Akhir):** Status *quest* berubah menjadi `is_completed = true`, `daily_activity` bertambah +1, *Gems* dan EXP bertambah sesuai tier harian, dan level naik apabila EXP ≥ 100.
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna menekan tombol centang (*Complete*) pada kartu *quest* aktif.
  2. Sistem memutar efek suara, memperbarui tampilan secara *optimistic*, dan mengirim `POST /api/habits/:id/complete`.
  3. Backend menjalankan transaksi basis data: memverifikasi *quest*, menghitung jumlah *quest* yang sudah selesai hari ini untuk menentukan tier *reward* (100% / 50% / 10%), memperbarui `habits`, `daily_activity`, dan `users` (Gems, EXP, Level).
  4. UI menampilkan notifikasi *Quest Complete!* beserta jumlah *Gems* & EXP yang didapat, serta notifikasi *Level Up!* jika level bertambah.
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (ID Quest Tidak Valid / Tidak Ditemukan):** Sistem mengembalikan `400 Bad Request` (ID bukan integer positif) atau `404 Not Found` (bukan milik user / tidak ada).
  - **A2 (Quest Sudah Diselesaikan Hari Ini):** Sistem menolak permintaan dengan `400 Bad Request` (`"Habit already completed today!"`).

---

### UC-08 - Mengubah Urutan Daily Quest (Drag & Drop Reorder)
- **ID & Nama Use Case:** UC-08 - Mengubah Urutan Daily Quest
- **Aktor:** Player, Admin
- **Deskripsi Singkat:** Pengguna mengubah urutan tampilan *Daily Quest* dengan cara menyeret (*drag and drop*) kartu *quest*.
- **Pre-condition (Kondisi Awal):** Pengguna terautentikasi dan memiliki minimal 2 *quest* pada tab **Quests**.
- **Post-condition (Kondisi Akhir):** Nilai `sort_order` pada tabel `habits` diperbarui sesuai urutan baru.
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna menyeret (*drag*) salah satu kartu *quest* dan menjatuhkannya (*drop*) pada posisi kartu target.
  2. Sistem memperbarui urutan daftar di UI dan mengirim `POST /api/habits/reorder` berisi array `habitIds`.
  3. Backend memperbarui `sort_order` masing-masing *quest* dalam satu transaksi basis data dan mengembalikan daftar terbaru (`200 OK`).
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Format habitIds Tidak Valid):** Jika `habitIds` bukan array, backend mengembalikan `400 Bad Request`.
  - **A2 (Gagal Simpan ke Server):** UI mengembalikan urutan kartu ke posisi sebelumnya (*revert*) dan menampilkan peringatan.

---

### UC-09 - Menghapus Daily Quest
- **ID & Nama Use Case:** UC-09 - Menghapus Daily Quest
- **Aktor:** Player, Admin
- **Deskripsi Singkat:** Pengguna menghapus *Daily Quest* yang sudah tidak diperlukan dari daftar.
- **Pre-condition (Kondisi Awal):** Pengguna terautentikasi dan memiliki minimal satu *quest*.
- **Post-condition (Kondisi Akhir):** Data *quest* terhapus dari tabel `habits` dan daftar *quest* diperbarui.
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna menekan tombol hapus pada salah satu kartu *quest*.
  2. Sistem menampilkan dialog konfirmasi (`"Are you sure you want to delete this quest?"`).
  3. Pengguna memilih **OK/Ya**.
  4. Sistem mengirim `DELETE /api/habits/:id`, menghapus data dari basis data, dan memperbarui daftar *quest* di UI.
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Pengguna Membatalkan Konfirmasi):** Pengguna menekan **Cancel** pada dialog konfirmasi; penghapusan dibatalkan.
  - **A2 (Quest Tidak Ditemukan / ID Tidak Valid):** Backend mengembalikan `400 Bad Request` atau `404 Not Found`, dan UI mengembalikan kartu yang sempat terhapus.

---

### UC-10 - Melihat Status Limited Banner & Melakukan Gacha Pull
- **ID & Nama Use Case:** UC-10 - Melihat Status Limited Banner & Melakukan Gacha Pull
- **Aktor:** Player, Admin
- **Deskripsi Singkat:** Pengguna membuka modal Gacha Banner, melihat status *Standard* maupun *Limited Banner* beserta *pity counter*, dan melakukan *pull* menggunakan 50 Gems.
- **Pre-condition (Kondisi Awal):** Pengguna terautentikasi dan memiliki minimal 50 Gems.
- **Post-condition (Kondisi Akhir):** Gems berkurang 50, *pity* diperbarui (atau direset jika mendapat SSR), item masuk ke `inventory` (atau menjadi *Shards* jika duplikat), dan riwayat tercatat di `gacha_history`.
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna menekan ikon **Gacha Banner** di header.
  2. Sistem mengambil status *Limited Banner* melalui `GET /api/banner/limited-status` dan menampilkan tab **STANDARD** serta **LIMITED** beserta *Pity Bar* (`0 / 20`).
  3. Pengguna memilih banner dan menekan tombol **Pull (50 Gems)**.
  4. UI menampilkan animasi *rolling* pada `GachaOverlay` (pengguna dapat menekan **SKIP**) dan mengirim `POST /api/gacha/pull`.
  5. Backend memotong 50 Gems, menjalankan mekanik *gacha* (termasuk *Hard Pity* ke-20 dan sistem 50/50 *guaranteed* pada *Limited Banner*), menyimpan hasil ke `inventory`/`shards` dan `gacha_history`, lalu mengembalikan hasil.
  6. UI menampilkan hasil item, status *rank* (R/SR/SSR), badge 50/50 atau *duplicate shards* jika ada.
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Gems Kurang dari 50):** UI/Backend menolak *pull* dan menampilkan pesan `"Gems tidak cukup!"` (`400 Bad Request`).
  - **A2 (Limited Banner Sudah Berakhir):** Tab *Limited* dinonaktifkan dengan label `ENDED` dan pengguna diarahkan ke *Standard Banner*.
  - **A3 (Rate Limit Terlampaui):** Jika melebihi 50 *pull* per menit, backend mengembalikan `429 Too Many Requests`.

---

### UC-11 - Mengelola Inventory, Equip/Unequip Kosmetik, & Item Index
- **ID & Nama Use Case:** UC-11 - Mengelola Inventory, Equip/Unequip Kosmetik, & Item Index
- **Aktor:** Player, Admin
- **Deskripsi Singkat:** Pengguna menelusuri kosmetik yang dimiliki di *Inventory*, memasang (*equip*) atau melepas (*unequip*) kosmetik, serta melihat seluruh koleksi pada *Item Collection Index*.
- **Pre-condition (Kondisi Awal):** Pengguna terautentikasi dan berada pada tab **Inventory**.
- **Post-condition (Kondisi Akhir):** Kolom kosmetik terpasang (`equipped_theme`, `equipped_border`, `equipped_font`) pada tabel `users` diperbarui dan tampilan tema/nama/border aplikasi berubah sesuai kosmetik yang dipasang.
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna membuka tab **Inventory**, memilih kategori (`Themes`, `Borders`, `Titles & Fonts`), serta dapat menyaring berdasarkan *rarity* (`All`, `R`, `SR`, `SSR`) atau kata kunci pencarian.
  2. Pengguna menekan tombol **Equip** pada item yang dimiliki.
  3. Sistem mengirim `POST /api/gacha/equip`, memvalidasi kepemilikan item di `inventory`, memperbarui kolom kosmetik pada `users`, dan menerapkan gaya visual baru secara langsung.
  4. Pengguna dapat menekan **Unequip** (`POST /api/gacha/unequip`) untuk mengembalikan tampilan ke *default*, atau membuka **Item Index** untuk melihat daftar item yang sudah terbuka maupun yang masih terkunci.
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Item Tidak Dimiliki):** Jika *request* `equip` mengirim `itemId` yang tidak ada di `inventory` user, backend mengembalikan `400 Bad Request` (`"You don't own this item yet!"`).
  - **A2 (ID Item Tidak Valid):** Jika `itemId` kosong atau bukan string, backend mengembalikan `400 Bad Request`.

---

### UC-12 - Bertransaksi di Shop (Redeem Kosmetik, Gacha Ticket, & Streak Shield)
- **ID & Nama Use Case:** UC-12 - Bertransaksi di Shop
- **Aktor:** Player, Admin
- **Deskripsi Singkat:** Pengguna menukarkan *Shards* di tab **Shops** untuk membeli kosmetik spesifik, *Gacha Ticket* (60 Shards), atau *Streak Shield* (120 Shards).
- **Pre-condition (Kondisi Awal):** Pengguna terautentikasi dan berada pada tab **Shops**.
- **Post-condition (Kondisi Akhir):** *Shards* pengguna berkurang sesuai harga; kosmetik masuk ke `inventory`, atau *Gacha Ticket* langsung memicu 1x *pull* standar, atau `streak_shield` bertambah +1.
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna membuka tab **Shops**; sistem memuat daftar item yang belum dimiliki melalui `GET /api/shop/items`.
  2. Untuk membeli kosmetik: pengguna memilih tab *Cosmetics*, menyaring *rarity*/pencarian bila perlu, dan menekan tombol beli pada item; sistem memanggil `POST /api/shop/redeem`.
  3. Untuk membeli *Booster*: pengguna memilih tab *Boosters*, lalu membeli **Gacha Ticket** (`POST /api/shop/buy-ticket`) atau **Streak Shield** (`POST /api/shop/buy-shield`).
  4. Backend memvalidasi kecukupan *Shards* dalam transaksi basis data, memotong *Shards*, dan memperbarui data pengguna.
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Shards Tidak Mencukupi):** Sistem menolak transaksi dan mengembalikan `400 Bad Request` (`"Shards tidak cukup!"`).
  - **A2 (Item Sudah Dimiliki / Limited):** Jika item sudah ada di `inventory` atau merupakan item *limited*, backend mengembalikan `400 Bad Request`.

---

### UC-13 - Melihat Activity Heatmap & Statistik Aktivitas
- **ID & Nama Use Case:** UC-13 - Melihat Activity Heatmap & Statistik Aktivitas
- **Aktor:** Player, Admin
- **Deskripsi Singkat:** Pengguna memantau riwayat konsistensi penyelesaian *Daily Quest* dalam bentuk statistik dan kalender *heatmap*.
- **Pre-condition (Kondisi Awal):** Pengguna terautentikasi dan membuka tab **Activity**.
- **Post-condition (Kondisi Akhir):** Statistik ringkasan (*Hari Aktif*, *Rekor Sehari*, *Max Streak*) dan visualisasi *heatmap* tampil sesuai periode yang dipilih.
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna membuka tab **Activity**.
  2. Sistem memanggil `GET /api/activity-history` dan menghitung tingkat intensitas harian (level 0–4).
  3. Pengguna dapat berpindah antar tab periode: **This Week**, **This Month**, dan **This Year**.
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Belum Ada Aktivitas):** Sistem menampilkan kalender dengan nilai 0 pada seluruh hari.

---

### UC-14 - Melihat Leaderboard & Player Card (Showcase)
- **ID & Nama Use Case:** UC-14 - Melihat Leaderboard & Player Card
- **Aktor:** Player, Admin
- **Deskripsi Singkat:** Pengguna melihat peringkat pemain berdasarkan Level atau Streak, mencari pemain, serta membuka, menyalin UID, dan mengunduh *Player Card* dalam format PNG.
- **Pre-condition (Kondisi Awal):** Pengguna terautentikasi.
- **Post-condition (Kondisi Akhir):** Daftar peringkat tampil sesuai filter/halaman; *Player Card* pribadi atau pemain lain dapat dilihat, disalin UID-nya, atau diunduh sebagai berkas PNG.
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna membuka tab **Leaderboard**.
  2. Sistem memuat peringkat `Top Level` (`GET /api/leaderboard/level`) atau `Top Streak` (`GET /api/leaderboard/streak`) beserta posisi peringkat pribadi (`myRank`).
  3. Pengguna dapat mencari pemain berdasarkan username atau berpindah halaman (*pagination*).
  4. Pengguna mengklik salah satu pemain pada leaderboard (memanggil `GET /api/players/:id/profile`) atau mengklik avatar profil sendiri di header untuk membuka **ShowcaseModal (Player Card)**.
  5. Pengguna dapat menekan **Copy UID** atau **Download PNG** untuk menyimpan kartu profil.
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Pemain Tidak Ditemukan):** Pencarian menampilkan pesan `"Player ... not found."` atau `GET /api/players/:id/profile` mengembalikan `404 Not Found`.
  - **A2 (ID Pemain Tidak Valid):** Backend mengembalikan `400 Bad Request` (`"ID pemain tidak valid."`).

---

### UC-15 - Mengelola Limited Banner (Admin)
- **ID & Nama Use Case:** UC-15 - Mengelola Limited Banner (Admin)
- **Aktor:** Admin
- **Deskripsi Singkat:** Admin membuat jadwal *Limited Banner* baru dan melihat daftar seluruh *Limited Banner* yang pernah dibuat.
- **Pre-condition (Kondisi Awal):** Pengguna terautentikasi dengan akun yang memiliki `role = 'admin'`.
- **Post-condition (Kondisi Akhir):** Data *Limited Banner* baru tersimpan di tabel `limited_banners` dan dapat dilihat pada daftar banner admin.
- **Main Flow (Alur Utama / Normal):**
  1. Admin mengirim permintaan `POST /api/admin/banner/create` dengan data `name`, `rateUpItemId`, `startDate`, dan `durationDays`.
  2. Sistem memverifikasi `role === 'admin'` pada tabel `users`.
  3. Sistem memvalidasi seluruh field, menghitung `endDate = startDate + durationDays`, dan menyimpan banner ke `limited_banners`.
  4. Admin dapat melihat seluruh daftar banner melalui `GET /api/admin/banners`.
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Akses Bukan Admin):** Jika `role !== 'admin'`, sistem menolak dengan `403 Forbidden` (`"Akses ditolak: Hanya untuk Admin."`).
  - **A2 (Data Banner Tidak Valid):** Jika `name` kosong, `startDate` tidak valid, atau `durationDays <= 0` / bukan integer, sistem mengembalikan `400 Bad Request`.

---

### UC-16 - Memeriksa Status Koneksi Database
- **ID & Nama Use Case:** UC-16 - Memeriksa Status Koneksi Database
- **Aktor:** Guest, Player, Admin
- **Deskripsi Singkat:** Pengguna atau administrator memeriksa apakah server aplikasi terhubung dengan baik ke basis data PostgreSQL melalui halaman `/db-status`.
- **Pre-condition (Kondisi Awal):** Pengguna mengakses rute `/db-status` di *browser*.
- **Post-condition (Kondisi Akhir):** Status koneksi (`Connected` atau `Disconnected`) dan waktu pengecekan terakhir ditampilkan.
- **Main Flow (Alur Utama / Normal):**
  1. Pengguna membuka URL `/db-status`.
  2. Sistem secara otomatis memanggil `GET /api/health/db`.
  3. Backend menjalankan query `SELECT 1` ke PostgreSQL dan mengembalikan `200 OK { status: "connected" }`.
  4. UI menampilkan indikator hijau bertuliskan **Connected**. Pengguna dapat menekan **Check again** untuk mengulang pengecekan.
- **Alternative / Exception Flow (Alur Alternatif / Gagal):**
  - **A1 (Database Tidak Terjangkau):** Query `SELECT 1` gagal; backend mengembalikan `503 Service Unavailable { status: "disconnected" }` dan UI menampilkan indikator merah bertuliskan **Disconnected**.

---

## TAHAP 3: Penyusunan Test Case (Skenario Pengujian)

> **Catatan Status Pengujian:**
> - Status `Passed (Unit Test Mock)` menandakan skenario telah dijalankan dan terverifikasi lulus pada pengujian otomatis backend (`server/tests/server.test.js` — 45/45 test *passed* dengan *mocked* DB & Auth).
> - Status `[Belum Diuji]` menandakan skenario belum dijalankan secara *end-to-end* terhadap server/UI dan basis data PostgreSQL langsung.

### 3.1 Modul Autentikasi & Manajemen Sesi (UC-01 s.d. UC-04)

| Test Case ID | Modul / Use Case | Judul Skenario Uji | Pre-condition | Langkah Pengujian (Test Steps) | Data Uji (Test Data) | Hasil yang Diharapkan (Expected Result) | Status (Actual) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC-01 | UC-01 / Registrasi | Registrasi berhasil dengan data valid | Pengguna berada di halaman Registrasi | 1. Isi Username, Email, dan Password valid.<br>2. Tunggu cek username selesai (`available`).<br>3. Klik tombol **Continue**. | `username`: `"Hero_01"`<br>`email`: `"hero01@test.com"`<br>`password`: `"Passw0rd!"` | Respons `201 Created`, cookie `gambit_access_token` & `gambit_refresh_token` disetel, data user tersanitasi (tanpa `password_hash`), user masuk ke Dashboard. | Passed (Unit Test Mock) |
| TC-02 | UC-01 / Registrasi | Registrasi gagal karena password kurang dari 8 karakter | Pengguna berada di halaman Registrasi | 1. Isi Username dan Email valid.<br>2. Isi Password sepanjang 7 karakter.<br>3. Kirim request `POST /api/auth/register`. | `username`: `"Hero_02"`<br>`email`: `"hero02@test.com"`<br>`password`: `"1234567"` | Respons `400 Bad Request` dengan pesan `"Password minimal harus 8 karakter!"`. Tombol Continue di UI tetap nonaktif. | Passed (Unit Test Mock) |
| TC-03 | UC-01 / Registrasi | Registrasi gagal karena format username tidak valid | Pengguna berada di halaman Registrasi | 1. Isi Username dengan karakter terlarang/terlalu pendek.<br>2. Isi Email & Password valid.<br>3. Kirim `POST /api/auth/register`. | `username`: `"ab"` atau `"user name!"`<br>`email`: `"hero03@test.com"`<br>`password`: `"Passw0rd!"` | Respons `400 Bad Request` dengan pesan `"Username 3-50 karakter, huruf/angka/underscore saja!"`. | Passed (Unit Test Mock) |
| TC-04 | UC-01 / Registrasi | Registrasi gagal karena email sudah terdaftar | Email sudah ada di tabel `users` | 1. Isi Username baru.<br>2. Isi Email yang sudah terdaftar.<br>3. Kirim `POST /api/auth/register`. | `username`: `"Hero_New"`<br>`email`: `"existing@test.com"`<br>`password`: `"Passw0rd!"` | Respons `409 Conflict` dengan pesan `"Email sudah dipakai!"`. | Passed (Unit Test Mock) |
| TC-05 | UC-01 / Registrasi | Registrasi gagal karena username sudah dipakai | Username sudah ada di tabel `users` | 1. Isi Username yang sudah terdaftar.<br>2. Isi Email baru & Password valid.<br>3. Kirim `POST /api/auth/register`. | `username`: `"existing_user"`<br>`email`: `"new@test.com"`<br>`password`: `"Passw0rd!"` | Indikator UI menunjukkan `✗ Username sudah dipakai`. Backend mengembalikan `409 Conflict` (`"Username sudah dipakai!"`). | Passed (Unit Test Mock) |
| TC-06 | UC-02 / Login | Login berhasil menggunakan email atau username valid | Akun terdaftar dan tidak terkunci | 1. Masukkan email/username terdaftar.<br>2. Masukkan password yang benar.<br>3. Klik **Log In**. | `identifier`: `"demo@gambit.local"`<br>`password`: `"Dem0Pass!23"` | Respons `200 OK`, `failed_login_count` direset ke 0, cookie sesi disetel, pengguna masuk ke Dashboard. | [Belum Diuji] |
| TC-07 | UC-02 / Login | Login gagal dengan field kosong | Pengguna berada di halaman Login | 1. Kosongkan `identifier` atau `password`.<br>2. Kirim `POST /api/auth/login`. | `identifier`: `""`<br>`password`: `""` | Respons `400 Bad Request` (`"Email/Username dan password wajib diisi!"`). | Passed (Unit Test Mock) |
| TC-08 | UC-02 / Login | Login gagal dengan password salah | Akun terdaftar | 1. Masukkan identifier valid.<br>2. Masukkan password salah.<br>3. Klik **Log In**. | `identifier`: `"demo@gambit.local"`<br>`password`: `"WrongPass123"` | Respons `400 Bad Request` dengan pesan generik `"Email/Username atau Password salah."`, `failed_login_count` bertambah +1. | Passed (Unit Test Mock) |
| TC-09 | UC-02 / Login | Login ditolak saat akun dalam status terkunci (lockout) | Akun gagal login ≥ 5 kali (`locked_until` > sekarang) | 1. Masukkan identifier akun yang terkunci dan password.<br>2. Kirim `POST /api/auth/login`. | `identifier`: `"locked@test.com"`<br>`password`: `"AnyPass123"` | Respons `423 Locked` dengan pesan `"Akun terkunci. Coba lagi nanti."`. | Passed (Unit Test Mock) |
| TC-10 | UC-03 / Sesi & Logout | Akses `/api/auth/me` tanpa cookie atau token tidak valid | Tidak ada cookie sesi / token rusak | 1. Kirim `GET /api/auth/me` tanpa cookie atau dengan token invalid. | Cookie: kosong / `"invalid.jwt.token"` | Respons `401 Unauthorized` (`"Akses ditolak. Sesi tidak ditemukan."` atau `"Sesi kedaluwarsa atau token tidak valid."`). | Passed (Unit Test Mock) |
| TC-11 | UC-03 / Sesi & Logout | Rotasi refresh token dan deteksi token reuse | Pengguna memiliki `gambit_refresh_token` aktif | 1. Kirim `POST /api/auth/refresh` dengan token valid.<br>2. Kirim ulang `POST /api/auth/refresh` dengan token lama yang sama. | Cookie: `gambit_refresh_token=<token_lama>` | Permintaan ke-1 berhasil (`200 OK`) dan memberi cookie baru. Permintaan ke-2 ditolak (`401 Unauthorized`, `"Sesi tidak valid."`) dan seluruh sesi user dicabut. | Passed (Unit Test Mock) |
| TC-12 | UC-03 / Sesi & Logout | Logout mencabut sesi dan menghapus cookie | Pengguna sedang login | 1. Klik menu profil → **Logout** (`POST /api/auth/logout`). | Cookie sesi aktif | Respons `200 OK`, sesi di `auth_sessions` ditandai `revoked_at`, cookie dihapus, UI kembali ke halaman Login. | Passed (Unit Test Mock) |
| TC-13 | UC-04 / Lupa & Reset Password | Permintaan forgot password untuk email terdaftar dan tidak terdaftar | Pengguna berada di halaman Forgot Password | 1. Masukkan email terdaftar lalu kirim.<br>2. Ulangi dengan email tidak terdaftar. | `email`: `"known@test.com"` dan `"unknown@test.com"` | Keduanya mengembalikan `200 OK` dengan pesan generik `"Jika email terdaftar, tautan reset telah dikirim."` (tanpa membocorkan token). | Passed (Unit Test Mock) |
| TC-14 | UC-04 / Lupa & Reset Password | Reset password berhasil dengan token valid | Token reset aktif dan belum kedaluwarsa | 1. Buka tautan reset dengan token valid.<br>2. Isi password baru & konfirmasi (≥ 8 karakter).<br>3. Klik **Set New Password**. | `token`: `"<valid_token>"`<br>`newPassword`: `"NewPass!23"` | Respons `200 OK`, password diperbarui, token ditandai `used_at`, seluruh sesi lama dicabut. | Passed (Unit Test Mock) |
| TC-15 | UC-04 / Lupa & Reset Password | Reset password gagal jika token invalid/kedaluwarsa atau password < 8 karakter | Pengguna di halaman Reset Password | 1. Kirim token salah/kedaluwarsa atau `newPassword` < 8 karakter. | `token`: `"expired_token"`<br>`newPassword`: `"123"` | Respons `400 Bad Request` (`"Token reset tidak valid atau kedaluwarsa."` atau `"Password minimal harus 8 karakter!"`). | Passed (Unit Test Mock) |

### 3.2 Modul Daily Quest / Habits (UC-05 s.d. UC-09)

| Test Case ID | Modul / Use Case | Judul Skenario Uji | Pre-condition | Langkah Pengujian (Test Steps) | Data Uji (Test Data) | Hasil yang Diharapkan (Expected Result) | Status (Actual) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC-16 | UC-05 / Dashboard | Memuat dashboard dan filter/pencarian quest | Pengguna sudah login dan memiliki beberapa quest | 1. Buka tab **Quests**.<br>2. Ketik kata kunci pada kolom pencarian.<br>3. Pilih filter `Active` lalu `Completed`. | `searchQuery`: `"Olahraga"`<br>`statusFilter`: `"active"` / `"completed"` | Daftar quest tersaring sesuai kata kunci dan status penyelesaian secara *real-time*. | [Belum Diuji] |
| TC-17 | UC-06 / Tambah Quest | Menambah Daily Quest baru dengan nama valid | Pengguna sudah login di tab Quests | 1. Ketik nama quest (1–255 karakter).<br>2. Tekan tombol **Add**. | `name`: `"Membaca buku 15 menit"` | Respons `200 OK`, quest baru muncul di daftar paling bawah dengan `streak: 0` dan `is_completed: false`. | Passed (Unit Test Mock) |
| TC-18 | UC-06 / Tambah Quest | Gagal menambah quest dengan nama kosong atau melebihi 255 karakter | Pengguna sudah login | 1. Kirim `POST /api/habits` dengan `name` kosong (`"   "`) atau 256 karakter. | `name`: `""` dan `"a".repeat(256)` | Respons `400 Bad Request` (`"Habit name cannot be empty!"` atau `"Nama habit maksimal 255 karakter!"`). | Passed (Unit Test Mock) |
| TC-19 | UC-07 / Selesaikan Quest | Menyelesaikan quest pertama hari ini (Tier 100%) dan naik level | Pengguna punya quest belum selesai dan EXP = 60 | 1. Klik tombol centang pada quest aktif (`POST /api/habits/:id/complete`). | `habitId`: `1` (completedToday = 0, user EXP = 60) | Respons `200 OK`, user mendapat +50 EXP & +30 Gems (tier `100%`), level naik +1, EXP menjadi 10, `daily_activity` bertambah. | Passed (Unit Test Mock) |
| TC-20 | UC-07 / Selesaikan Quest | Menyelesaikan quest pada tier 50% (ke-6) dan tier 10% (ke-11) | Pengguna sudah menyelesaikan 5 atau 10 quest hari ini | 1. Selesaikan quest ke-6 hari ini.<br>2. Selesaikan quest ke-11 hari ini. | `completedToday`: `5` dan `10` | Quest ke-6 memberi +25 EXP & +15 Gems (`50%`). Quest ke-11 memberi +5 EXP & +3 Gems (`10%`). | [Belum Diuji] |
| TC-21 | UC-07 / Selesaikan Quest | Gagal menyelesaikan quest yang sudah selesai atau tidak ditemukan | Quest sudah `is_completed = true` atau ID tidak ada | 1. Kirim `POST /api/habits/:id/complete` untuk quest yang sudah selesai / ID tidak valid. | `habitId`: `9999` (tidak ada) dan `1` (sudah selesai) | Respons `404 Not Found` (`"Habit not found"`) atau `400 Bad Request` (`"Habit already completed today!"`). | Passed (Unit Test Mock) |
| TC-22 | UC-08 / Reorder Quest | Mengubah urutan quest secara atomik | Pengguna memiliki minimal 2 quest | 1. *Drag & drop* quest ke posisi baru (`POST /api/habits/reorder`). | `habitIds`: `[3, 1, 2]` | Respons `200 OK`, kolom `sort_order` diperbarui sesuai indeks array dan urutan bertahan setelah refresh. | Passed (Unit Test Mock) |
| TC-23 | UC-08 / Reorder Quest | Gagal reorder jika `habitIds` bukan array | Pengguna sudah login | 1. Kirim `POST /api/habits/reorder` dengan `habitIds` bertipe string/null. | `habitIds`: `"1,2,3"` | Respons `400 Bad Request` (`"habitIds harus berupa array."`). | [Belum Diuji] |
| TC-24 | UC-09 / Hapus Quest | Menghapus quest milik sendiri dan gagal jika tidak ditemukan | Pengguna memiliki quest ID 1 | 1. Klik hapus pada quest ID 1 dan konfirmasi.<br>2. Uji hapus ID `9999`. | `habitId`: `1` dan `9999` | ID 1 terhapus (`200 OK`). ID 9999 mengembalikan `404 Not Found` (`"Habit not found"`). | Passed (Unit Test Mock) |

### 3.3 Modul Gacha, Inventory, & Shop (UC-10 s.d. UC-12)

| Test Case ID | Modul / Use Case | Judul Skenario Uji | Pre-condition | Langkah Pengujian (Test Steps) | Data Uji (Test Data) | Hasil yang Diharapkan (Expected Result) | Status (Actual) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC-25 | UC-10 / Gacha | Melakukan Gacha Pull Standard saat Gems cukup dan Hard Pity tercapai | User memiliki ≥ 50 Gems dan `standard_pity = 19` | 1. Buka Gacha Banner → pilih **STANDARD**.<br>2. Klik tombol Pull (`POST /api/gacha/pull`). | `bannerType`: `"standard"`<br>`gems`: `100`, `standard_pity`: `19` | Gems berkurang 50, `standard_pity` direset ke 0, item SSR diperoleh (`isTopTierPull: true`), item masuk `inventory` atau dikonversi ke Shards jika duplikat. | Passed (Unit Test Mock) |
| TC-26 | UC-10 / Gacha | Gagal melakukan Gacha Pull saat Gems < 50 | User memiliki Gems < 50 | 1. Buka Gacha Banner.<br>2. Kirim `POST /api/gacha/pull`. | `gems`: `30` | Respons `400 Bad Request` (`"Not enough gems! Go do your habits! 😤"`). | Passed (Unit Test Mock) |
| TC-27 | UC-10 / Gacha | Mekanik 50/50 dan Guaranteed pada Limited Banner | Limited Banner aktif, `gems >= 50` | 1. Lakukan pull pada `bannerType: "limited"` hingga mendapat SSR.<br>2. Jika kalah 50/50 (`limited_guaranteed = true`), pull hingga SSR berikutnya. | `bannerType`: `"limited"` | Jika kalah 50/50: mendapat SSR standar dan `limited_guaranteed` menjadi `true`. SSR berikutnya dijamin `ssr_matrix`. | [Belum Diuji] |
| TC-28 | UC-11 / Inventory | Equip dan Unequip item kosmetik yang dimiliki | Item `r_blue` ada di `inventory` user | 1. Buka tab **Inventory**.<br>2. Klik **Equip** pada item `r_blue` (`POST /api/gacha/equip`).<br>3. Klik **Unequip** (`POST /api/gacha/unequip`). | `itemId`: `"r_blue"` | Equip menyetel `equipped_border = "r_blue"`. Unequip menyetel `equipped_border = null`. Keduanya mengembalikan `200 OK`. | Passed (Unit Test Mock) |
| TC-29 | UC-11 / Inventory | Gagal Equip item yang belum dimiliki | Item `ssr_matrix` tidak ada di `inventory` user | 1. Kirim `POST /api/gacha/equip` dengan `itemId: "ssr_matrix"`. | `itemId`: `"ssr_matrix"` | Respons `400 Bad Request` (`"You don't own this item yet!"`). | [Belum Diuji] |
| TC-30 | UC-12 / Shop | Redeem item kosmetik di Shop berhasil & gagal jika Shards kurang | Item belum dimiliki user | 1. Uji redeem `r_blue` (harga 100 Shards) saat Shards = 150.<br>2. Ulangi saat Shards = 50. | `itemId`: `"r_blue"`<br>`shards`: `150` dan `50` | Saat Shards 150: `200 OK`, Shards menjadi 50, item masuk `inventory`. Saat Shards 50: `400 Bad Request` (`"Shards tidak cukup!"`). | Passed (Unit Test Mock) |
| TC-31 | UC-12 / Shop | Membeli Gacha Ticket (60 Shards) dan Streak Shield (120 Shards) | User berada di tab Shops → Boosters | 1. Klik beli **Streak Shield** saat Shards = 120 dan saat Shards = 50.<br>2. Klik beli **Gacha Ticket** saat Shards = 60. | `shards`: `120`, `50`, `60` | Beli Shield (120 Shards): `200 OK`, `streak_shield + 1`; (50 Shards): `400 Bad Request`. Beli Ticket (60 Shards): `200 OK`, memicu 1x gacha standar. | Passed (Unit Test Mock) |

### 3.4 Modul Activity, Leaderboard, Admin, & Sistem (UC-13 s.d. UC-16)

| Test Case ID | Modul / Use Case | Judul Skenario Uji | Pre-condition | Langkah Pengujian (Test Steps) | Data Uji (Test Data) | Hasil yang Diharapkan (Expected Result) | Status (Actual) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC-32 | UC-13 / Activity | Menampilkan Activity Heatmap mingguan, bulanan, dan tahunan | Pengguna sudah login | 1. Buka tab **Activity**.<br>2. Beralih antar tab `This Week`, `This Month`, dan `This Year`. | Data `daily_activity` dari `GET /api/activity-history` | Statistik Hari Aktif, Rekor Sehari, Max Streak, serta kalender heatmap tampil sesuai periode. | [Belum Diuji] |
| TC-33 | UC-14 / Leaderboard | Menampilkan Leaderboard Level & Streak dengan pagination dan pencarian | Pengguna sudah login | 1. Buka tab **Leaderboard**.<br>2. Uji tab `Top Level` & `Top Streak`.<br>3. Ketik username pada kolom pencarian. | `page=1`, `limit=10`, `search="Hero"` | Respons `200 OK` berisi daftar pemain terurut, `hasNextPage`, `myRank`, serta hasil tersaring sesuai kata kunci. | Passed (Unit Test Mock) |
| TC-34 | UC-14 / Player Card | Melihat profil pemain lain, menyalin UID, & ekspor PNG | Pengguna di Leaderboard / Header | 1. Klik baris pemain ID valid (`GET /api/players/:id/profile`).<br>2. Uji ID tidak valid (`abc`) & tidak ada (`9999`).<br>3. Klik **Copy UID** & **Download PNG**. | `id`: `2`, `"abc"`, `9999` | ID valid: `200 OK` & modal Showcase tampil; `"abc"`: `400 Bad Request`; `9999`: `404 Not Found`. UID tersalin dan PNG terunduh. | Passed (Unit Test Mock) |
| TC-35 | UC-15 / Admin Banner | Membuat Limited Banner oleh Admin dan penolakan untuk non-Admin | User login sebagai `player` dan `admin` | 1. Kirim `POST /api/admin/banner/create` sebagai `player`.<br>2. Kirim sebagai `admin` dengan data invalid (`durationDays: 0`) dan valid (`durationDays: 14`). | `name`: `"Cyber Banner"`, `rateUpItemId`: `"ssr_matrix"`, `durationDays`: `0` / `14` | `player` ditolak (`403 Forbidden`). `admin` dengan data invalid ditolak (`400 Bad Request`). `admin` dengan data valid berhasil (`200 OK`). | Passed (Unit Test Mock) |
| TC-36 | UC-16 / Database Status | Memeriksa status koneksi database pada `/db-status` | Server berjalan | 1. Buka `/db-status` saat DB aktif (`GET /api/health/db`).<br>2. Uji saat DB mati/terputus. | Kondisi DB: terhubung vs terputus | Saat terhubung: `200 OK { status: "connected" }` (indikator hijau). Saat terputus: `503 { status: "disconnected" }` (indikator merah). | Passed (Unit Test Mock) |
