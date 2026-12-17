# Software Requirements Specification (SRS)
## Gambit — Habit Daily Quest

| Atribut Dokumen | Keterangan |
|---|---|
| **Nama Produk** | Gambit (Habit Daily Quest) |
| **Standar Acuan** | IEEE Std 830-1998 / ISO/IEC/IEEE 29148:2018 |
| **Versi Dokumen** | 1.0 (As-Built Baseline) |
| **Tanggal** | 16 Desember 2026 |
| **Lingkup Spesifikasi** | Sistem terimplementasi (*as-built*): Frontend SPA/PWA (`client/`), Backend REST API (`server/`), Skema Basis Data PostgreSQL (`server/db/`), dan Konfigurasi Deployment (`vercel.json`) |
| **Pengelola / Kontributor** | `@arpusauri` (lihat [README.md](README.md)) |

---

## Daftar Isi

1. [Pendahuluan](#1-pendahuluan)
2. [Deskripsi Umum](#2-deskripsi-umum)
3. [Kebutuhan Antarmuka Eksternal](#3-kebutuhan-antarmuka-eksternal)
4. [Kebutuhan Fungsional](#4-kebutuhan-fungsional)
5. [Kebutuhan Non-Fungsional](#5-kebutuhan-non-fungsional)
6. [Model Data dan Skema Basis Data](#6-model-data-dan-skema-basis-data)
7. [Matriks Keterlacakan (Traceability Matrix)](#7-matriks-keterlacakan-traceability-matrix)
- [Lampiran A: Katalog Kosmetik dan Pemetaan Slot](#lampiran-a-katalog-kosmetik-dan-pemetaan-slot)
- [Lampiran B: Konfigurasi Environment dan Rate Limiting](#lampiran-b-konfigurasi-environment-dan-rate-limiting)

---

## 1. Pendahuluan

### 1.1 Tujuan
Dokumen *Software Requirements Specification* (SRS) ini mendefinisikan secara formal seluruh kebutuhan fungsional, kebutuhan non-fungsional, antarmuka eksternal, aturan bisnis, serta model data dari aplikasi web **Gambit (Habit Daily Quest)** berdasarkan kondisi sistem yang telah diimplementasikan (*as-built*). Dokumen ini ditujukan bagi pengembang, penguji (*QA/Test Engineer*), pemelihara perangkat lunak, serta pemangku kepentingan akademik sebagai acuan tunggal untuk verifikasi, validasi, pengujian, dan pemeliharaan sistem.

### 1.2 Ruang Lingkup Produk
**Gambit** adalah aplikasi web pelacak kebiasaan (*habit tracker*) berbasis gamifikasi RPG (*Role-Playing Game*) dan mekanik *gacha*. Pengguna mengubah kebiasaan harian menjadi *Daily Quest* yang dapat diselesaikan untuk memperoleh **EXP** (menaikkan level karakter) dan **Gems** (`💎`). Gems digunakan untuk melakukan *pull* pada sistem *gacha* (banner *Standard* maupun *Limited*) guna mengoleksi item kosmetik (tema aplikasi, bingkai profil, dan gaya/warna nama). Item duplikat otomatis terkonversi menjadi **Shards**, yang dapat ditukarkan di **Shop** untuk menebus kosmetik, membeli tiket *gacha*, atau membeli *Streak Shield*.

Ruang lingkup perangkat lunak mencakup:
1. **Modul Autentikasi & Manajemen Sesi**: Registrasi, validasi ketersediaan *username*, *login* berbasis *email/username* dengan proteksi *lockout*, sesi *HTTP-only cookie* (JWT akses + *refresh token* berotasi dengan deteksi penggunaan ulang), *logout*, serta pemulihan kata sandi (*forgot/reset password*).
2. **Modul Daily Quest (Habits)**: Pembuatan, pengurutan (*drag-and-drop / reorder*), penyelesaian harian dengan aturan *diminishing returns*, penghapusan, serta *reset* harian otomatis berdasarkan tanggal UTC.
3. **Modul Gacha & Limited Banner**: Mekanik *pull* Standard dan Limited dengan *hard pity* (20 *pull*), sistem jaminan 50/50 (*limited guaranteed*), riwayat *pull*, dan pengelolaan *Limited Banner* oleh *Admin*.
4. **Modul Inventory, Shop & Kustomisasi**: Penyimpanan kosmetik, pemasangan/pelepasan (*equip/unequip*), katalog *Shop*, penukaran *Shards*, pembelian *Gacha Ticket* dan *Streak Shield*, serta *Item Index*.
5. **Modul Aktivitas, Leaderboard & Showcase**: Kalender *heatmap* aktivitas (mingguan, bulanan, tahunan), papan peringkat (*Leaderboard* Level & Streak) dengan paginasi dan pencarian, inspeksi profil pemain lain, serta kartu *Showcase* yang dapat diekspor sebagai gambar PNG.
6. **Modul Sistem & PWA**: Pemantauan kesehatan koneksi basis data (`/db-status` & `/api/health/db`), efek audio Web Audio API, dan dukungan *Progressive Web App* (PWA).

### 1.3 Definisi, Akronim, dan Singkatan

| Istilah / Akronim | Definisi |
|---|---|
| **SRS** | *Software Requirements Specification* |
| **SPA / PWA** | *Single Page Application* / *Progressive Web App* |
| **Daily Quest / Habit** | Kebiasaan harian yang didaftarkan pengguna dan dapat diselesaikan satu kali per hari UTC |
| **Gems (`💎`)** | Mata uang utama dalam aplikasi yang diperoleh dari menyelesaikan *Daily Quest* |
| **EXP (XP)** | Poin pengalaman untuk menaikkan level pengguna (`100 EXP` per level) |
| **Shards** | Mata uang sekunder yang diperoleh dari duplikasi item *gacha* dan digunakan di *Shop* |
| **Gacha / Pull** | Mekanik pengundian acak item kosmetik dengan biaya Gems atau Shards (*Ticket*) |
| **Hard Pity** | Batas maksimum *pull* (`20`) yang menjamin perolehan item tingkat tertinggi (*SSR*) |
| **50/50 Guarantee** | Aturan pada *Limited Banner*: saat mendapat *SSR*, peluang mendapat item *rate-up* adalah 50%; jika kalah, *SSR* berikutnya di *Limited Banner* dijamin merupakan item *rate-up* |
| **Streak Shield** | Item pengaman *streak* yang dapat dibeli di *Shop* seharga `120 Shards` |
| **JWT** | *JSON Web Token* (ditandatangani dengan algoritma `HS256`) |
| **CSRF** | *Cross-Site Request Forgery* |
| **CSP** | *Content Security Policy* |
| **BVA / DT** | *Boundary Value Analysis* / *Decision Table* |

### 1.4 Referensi
- [README.md](README.md) — Dokumentasi instalasi, konfigurasi environment, dan deployment Gambit.
- [docs/custom-auth-azure-postgres.md](docs/custom-auth-azure-postgres.md) — Arsitektur autentikasi kustom dan migrasi Azure PostgreSQL.
- [TESTING_REPORT.md](TESTING_REPORT.md) — Laporan pengujian *Boundary Value Analysis* dan *Decision Table*.
- [server/db/migrations/001_initial_schema.sql](server/db/migrations/001_initial_schema.sql) — Definisi skema DDL PostgreSQL.
- [automation-tests/functional-e2e.spec.js](automation-tests/functional-e2e.spec.js) — Daftar *Use Case* (`UC-01` s.d. `UC-16`) dan *Test Case* E2E Playwright (`TC-01` s.d. `TC-36`).
- [server/tests/server.test.js](server/tests/server.test.js) — Suite *unit test* API backend (45 kasus uji Jest + Supertest).

### 1.5 Ikhtisar Dokumen
Bagian 2 menguraikan perspektif produk, fungsi utama, kelas pengguna, batasan teknis, dan asumsi. Bagian 3 merinci antarmuka pengguna, perangkat lunak, perangkat keras, dan spesifikasi REST API. Bagian 4 mendefinisikan kebutuhan fungsional terperinci dengan ID unik. Bagian 5 memaparkan kebutuhan non-fungsional. Bagian 6 menjabarkan model data PostgreSQL dan relasinya. Bagian 7 menyajikan matriks keterlacakan antara *Use Case*, kebutuhan, implementasi, dan pengujian.

---

## 2. Deskripsi Umum

### 2.1 Perspektif Produk
Gambit merupakan aplikasi web *full-stack* mandiri (*client-server*) yang dideploy dalam satu proyek Vercel menggunakan pola *same-origin proxy*:

```mermaid
flowchart TD
    A["Browser / PWA Client<br/>React 19 + Vite 8 + Tailwind CSS v4<br/>Web Audio + ServiceWorker"]

    B["Backend Application Server<br/>Node.js 20 + Express 5<br/>Custom Auth (JWT HS256 & bcryptjs)"]

    C[("PostgreSQL 14+ / Azure PostgreSQL<br/>8 Tabel Inti + schema_migrations<br/>Transaksi ACID & Row Lock")]

    A -->|"HTTPS<br/>Same-Origin /api/*<br/>Cookie HttpOnly"| B
    B -->|"TCP/TLS<br/>pg Pool<br/>SSL Verify in Production"| C

    classDef client fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef backend fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef database fill:#f3e8ff,stroke:#9333ea,color:#581c87

    class A client
    class B backend
    class C database
```

### 2.2 Fungsi Produk
Secara ringkas, sistem menyediakan kelompok fungsi berikut:
1. **Autentikasi & Akun**: Registrasi akun baru, cek ketersediaan *username* secara *real-time*, *login* via email atau *username*, pembaruan token otomatis (*refresh rotation*), *logout*, serta reset kata sandi melalui token satu kali pakai.
2. **Manajemen Daily Quest**: Tambah quest, lihat daftar quest aktif/selesai, cari quest, urutkan ulang (*reorder*), selesaikan quest harian dengan perhitungan hadiah bertingkat (*tier* 100%, 50%, 10%), hapus quest, dan *reset* status quest harian.
3. **Sistem Gacha & Banner**: *Standard Banner* permanen, *Limited Banner* berjangka waktu dengan item *rate-up*, mekanik *pity* terpisah (`standard_pity` dan `limited_pity`), konversi duplikat ke *Shards*, serta manajemen banner oleh *Admin*.
4. **Inventory, Shop & Personalisasi**: Penerapan tema visual, bingkai (*border*), dan gaya teks (*title/font*) secara dinamis pada UI serta kartu *Showcase* yang dapat diekspor menjadi file `.png`.
5. **Progres & Sosial**: Kalender aktivitas (*heatmap*) harian/mingguan/bulanan/tahunan, papan peringkat (*Leaderboard* Level dan Streak) dengan pencarian dan peringkat pengguna saat ini (`myRank`), serta pratinjau profil pemain lain.
6. **Diagnostik Sistem**: Halaman status koneksi database (`/db-status`) dan *endpoint* `/api/health/db`.

### 2.3 Karakteristik Pengguna

| Kelas Pengguna (`role`) | Deskripsi | Hak Akses Utama |
|---|---|---|
| **Guest (Belum Terautentikasi)** | Pengunjung yang belum memiliki sesi aktif | Mengakses halaman *Login*, *Register*, *Forgot Password*, *Reset Password*, halaman `/db-status`, `GET /api/auth/check-username`, `GET /api/banner/limited-status`, dan `GET /api/health/db`. |
| **Player (`role = 'player'`)** | Pengguna terdaftar standar (default saat registrasi) | Seluruh fitur *Daily Quest*, *Dashboard*, *Gacha Pull*, *Shop*, *Inventory & Equip*, *Activity Heatmap*, *Leaderboard*, *Player Profile*, dan *Showcase Card*. |
| **Admin (`role = 'admin'`)** | Pengguna dengan hak istimewa administratif di database | Seluruh hak akses *Player* ditambah hak membuat dan melihat daftar *Limited Banner* (`POST /api/admin/banner/create`, `GET /api/admin/banners`). |

### 2.4 Batasan Desain dan Implementasi
1. **Runtime & Stack**:
   - Backend wajib berjalan pada Node.js v20+ dengan Express v5 (`server/package.json`, `server/Dockerfile`).
   - Frontend dibangun menggunakan React 19, Vite 8, dan Tailwind CSS v4 (`client/package.json`).
   - Basis data wajib menggunakan PostgreSQL 14+ (kompatibel dengan Azure Database for PostgreSQL Flexible Server).
2. **Autentikasi & Kebijakan Keamanan**:
   - Sesi autentikasi tidak menggunakan *Bearer header* di *localStorage*, melainkan cookie `HttpOnly` (`gambit_access_token` dan `gambit_refresh_token`) dengan `SameSite=Lax` dan `Path=/`.
   - Tidak ada integrasi Supabase pada *runtime* produksi; seluruh otentikasi dan akses data ditangani oleh Express dan `pg.Pool`.
3. **Pembatasan Koneksi Serverless**:
   - Ukuran *connection pool* dibatasi `max: 5` per instans server (`server/db/pool.js`), dengan `idleTimeoutMillis: 30000` dan `connectionTimeoutMillis: 10000`.
4. **Zona Waktu Reset Harian**:
   - Logika *reset* quest harian (`resetDailyQuestsIfNeeded`) dan pencatatan `last_login` / `daily_activity` mengacu pada tanggal server dalam UTC (`CURRENT_DATE` / `toISOString().split("T")[0]`).
5. **Pengiriman Email Reset Password**:
   - Sistem mendukung konfigurasi variabel SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`); pada implementasi saat ini (`server/auth/mail.js`), tautan reset dicatat ke konsol server dan berkas log `logs/password-reset-links.log` sebagai *transport* pengembangan/MVP.

### 2.5 Asumsi dan Ketergantungan
- Pengguna mengakses aplikasi melalui browser modern (desktop atau mobile) yang mengaktifkan JavaScript, cookie pihak pertama (*first-party cookies*), dan opsional Web Audio API.
- Variabel environment wajib (`DATABASE_URL`, `JWT_ACCESS_SECRET`, `SESSION_SECRET`) telah terkonfigurasi sebelum server dijalankan; jika tidak tersedia, server akan menghentikan proses saat startup (`process.exit(1)`).
- Di lingkungan produksi (`NODE_ENV=production`), koneksi ke PostgreSQL mewajibkan TLS/SSL (`rejectUnauthorized: true`, dengan opsi `DATABASE_SSL_CA`) dan cookie HTTPS (`COOKIE_SECURE !== "false"`).
- Pada lingkungan Vercel, routing `/api/(.*)` diarahkan ke service `server` dan rute lainnya ke service `client` sebagaimana didefinisikan di `vercel.json`.

---

## 3. Kebutuhan Antarmuka Eksternal

### 3.1 Antarmuka Pengguna (User Interface)
Frontend dibangun sebagai SPA responsif dengan dukungan *mobile drawer* dan tema dinamis:
1. **Halaman Publik / Autentikasi**:
   - *Login Page* (`client/src/pages/LoginPage.jsx`): Input `identifier` (email/username) dan `password`, tombol masuk, tautan ke *Register* dan *Forgot Password*.
   - *Register Page* (`client/src/pages/RegisterPage.jsx`): Input `username` (dengan pengecekan ketersediaan *real-time* ter-debounce 500 ms), `email`, `password` (minimal 8 karakter).
   - *Forgot Password Page* (`client/src/pages/ForgotPasswordPage.jsx`): Input `email` dan pesan konfirmasi generik.
   - *Reset Password Page* (`client/src/pages/ResetPasswordPage.jsx`): Membaca parameter query `?token=...`, input `password` baru dan `confirmPassword`.
   - *Database Status Page* (`/db-status`, `client/src/pages/DatabaseStatusPage.jsx`): Menampilkan indikator status koneksi database (`Checking connection`, `Connected`, `Disconnected`) serta tombol `Check again`.
2. **Antarmuka Utama (Terautentikasi)**:
   - **Header & Navigasi**: Tab utama `Quests`, `Activity` (*Heatmap*), `Leaderboard`, `Inventory`, dan `Shop`; tampilan ringkas saldo `Gems` dan `Shards`; tombol buka *Gacha Banners*; menu pengguna (*Show Card*, *Install App* bila PWA tersedia, *Logout*).
   - **User Profile Section** (`UserProfileSection.jsx`): Menampilkan nama pengguna dengan kosmetik *title/font* & *border* aktif, Level, bar progres EXP (`exp / 100`), total Gems, Shards, Streak Shield, serta statistik pemain.
   - **Quest Section** (`QuestSection.jsx`): Input tambah quest, pencarian quest, filter tab (`Active` / `Completed` / `All`), daftar kartu quest dengan fitur *drag-and-drop reorder*, tombol selesaikan (*Complete*), dan tombol hapus (*Delete*).
   - **Banner & Gacha Overlay** (`BannerOverlay.jsx`, `GachaOverlay.jsx`): Pilihan tab `Standard Banner` dan `Limited Banner` (beserta sisa waktu aktif dan *pity bar* `x / 20`), animasi gulungan *gacha* dengan tombol *Skip*, tampilan hasil drop & konversi duplikat menjadi *Shards*.
   - **Inventory & Item Index** (`InventorySection.jsx`, `ItemIndex.jsx`): Daftar item yang dimiliki dengan tombol `Equip` / `Unequip`, serta ensiklopedia seluruh item (`ALL`, `THEMES`, `BORDERS`, `TITLES`).
   - **Shop Section** (`ShopSection.jsx`): Tab `Cosmetics` (filter rarity `All`, `R`, `SR`, `SSR` & pencarian) dan tab `Boosters` (`Gacha Ticket` seharga `60 Shards` dan `Streak Shield` seharga `120 Shards`).
   - **Activity Heatmap** (`HabitHeatmap.jsx`): Visualisasi aktivitas penyelesaian quest dalam 3 mode tampilan: Mingguan (`Week`), Bulanan (`Month`), dan Tahunan (`Year` via `react-activity-calendar` 365 hari dengan 5 tingkat intensitas warna).
   - **Leaderboard Section** (`LearderboardSection.jsx`): Tab peringkat `Level` dan `Streak`, kolom pencarian *username*, kontrol paginasi, banner peringkat pribadi (`myRank`), dan klik pemain untuk melihat profil publiknya.
   - **Showcase Modal** (`ShowcaseModal.jsx`): Kartu profil bergaya sesuai kosmetik aktif dengan fitur salin UID ke *clipboard* dan unduh gambar PNG (`html-to-image`).
   - **Notification Overlay & Audio** (`NotificationOverlay.jsx`, `soundEngine.js`): *Toast* notifikasi sukses/peringatan/level-up dan sintesis suara Web Audio (`complete`, `level_up`, `gacha_tick`, `pull_click`, `ssr_drop`).

### 3.2 Antarmuka Perangkat Keras
- Tidak memerlukan perangkat keras khusus. Sistem berjalan pada perangkat desktop maupun mobile standar dengan layar sentuh atau tetikus/papan ketik serta dukungan keluaran audio (opsional) untuk efek suara browser.

### 3.3 Antarmuka Perangkat Lunak

| Komponen | Teknologi / Pustaka | Versi / Spesifikasi | Peran |
|---|---|---|---|
| **Basis Data** | PostgreSQL (`pg` driver) | PostgreSQL 14+, `pg ^8.21.0` | Penyimpanan relasional persisten dan kontrol transaksi |
| **Web Server** | Node.js + Express | Node 20+, `express ^5.2.1` | Penyedia REST API, middleware auth, rate limit, dan CORS |
| **Keamanan & Auth** | `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `express-rate-limit` | `bcryptjs ^3.0.3`, `jsonwebtoken ^9.0.2` | Hashing password, penandatanganan/verifikasi JWT, parsing cookie, proteksi brute-force |
| **Frontend Framework** | React + Vite + Tailwind CSS | `react ^19.2.6`, `vite ^8.0.12`, `tailwindcss ^4.3.0` | Antarmuka pengguna SPA dan build aset statis |
| **Utilitas Client** | `html-to-image`, `react-activity-calendar`, `@vercel/analytics`, `@vercel/speed-insights` | Sesuai `client/package.json` | Ekspor PNG kartu showcase, kalender heatmap 365 hari, telemetri Vercel |
| **PWA** | Web App Manifest (`manifest.json`) & Service Worker (`sw.js`) | Display `standalone`, orientasi `portrait` | Instalabilitas aplikasi pada perangkat mobile dan desktop |

### 3.4 Antarmuka Komunikasi dan Spesifikasi REST API
Seluruh komunikasi client-server menggunakan protokol HTTPS (atau HTTP di lingkungan lokal) dengan format payload **JSON** (`Content-Type: application/json`) dan pengiriman kredensial cookie (`credentials: "include"`).

#### 3.4.1 Ringkasan Endpoint API

| Kategori | Method & Path | Auth | Deskripsi Singkat |
|---|---|---|---|
| **System** | `GET /` | Publik | Health ping server (`200`) |
| **System** | `GET /api/health/db` | Publik | Uji koneksi PostgreSQL (`SELECT 1`); `200` / `503` |
| **Auth** | `GET /api/auth/check-username?username=...` | Publik | Cek ketersediaan username (`{ available: boolean }`) |
| **Auth** | `POST /api/auth/register` | Publik | Registrasi akun baru, buat sesi, set cookie (`201`) |
| **Auth** | `POST /api/auth/login` | Publik | Login dengan email/username + password, cek lockout (`200`) |
| **Auth** | `GET /api/auth/me` | Cookie JWT | Mengambil profil pengguna aktif yang sudah disanitasi |
| **Auth** | `POST /api/auth/refresh` | Refresh Cookie | Rotasi refresh token & perbarui access token |
| **Auth** | `POST /api/auth/logout` | Opsional Cookie | Cabut refresh session aktif dan hapus cookie |
| **Auth** | `POST /api/auth/forgot-password` | Publik | Buat token reset ter-hash & kirim tautan (respons generik) |
| **Auth** | `POST /api/auth/reset-password` | Publik | Validasi token body, ubah password, cabut seluruh sesi |
| **Dashboard** | `GET /api/dashboard` | Cookie JWT | Reset harian jika perlu, muat profil teragregasi & daftar habit |
| **Habits** | `POST /api/habits` | Cookie JWT | Buat habit baru (`name` 1–255 karakter) |
| **Habits** | `POST /api/habits/:id/complete` | Cookie JWT | Selesaikan habit hari ini, hitung EXP/Gems/Level & log aktivitas |
| **Habits** | `POST /api/habits/reorder` | Cookie JWT | Perbarui `sort_order` habit secara atomik |
| **Habits** | `DELETE /api/habits/:id` | Cookie JWT | Hapus habit milik pengguna |
| **Gacha** | `GET /api/banner/limited-status` | Publik | Status banner limited aktif & jadwal banner berikutnya |
| **Gacha** | `POST /api/gacha/pull` | Cookie JWT | Tarik gacha (`standard` / `limited`) seharga `50 Gems` |
| **Gacha** | `POST /api/gacha/equip` | Cookie JWT | Pasang item kosmetik yang dimiliki ke slot terkait |
| **Gacha** | `POST /api/gacha/unequip` | Cookie JWT | Lepas item kosmetik dari slot terkait |
| **Shop** | `GET /api/shop/items` | Cookie JWT | Daftar item kosmetik belum dimiliki, saldo shards, harga ticket/shield |
| **Shop** | `POST /api/shop/redeem` | Cookie JWT | Tukar `Shards` dengan item kosmetik non-limited |
| **Shop** | `POST /api/shop/buy-ticket` | Cookie JWT | Beli `Gacha Ticket` (`60 Shards`) dan langsung eksekusi pull standard |
| **Shop** | `POST /api/shop/buy-shield` | Cookie JWT | Beli `Streak Shield` (`120 Shards`), tambah `streak_shield + 1` |
| **Activity** | `GET /api/activity-history` | Cookie JWT | Riwayat aktivitas harian (`date`, `count`, `level` 0–4) |
| **Social** | `GET /api/leaderboard/level` | Cookie JWT | Leaderboard berdasarkan `level DESC, exp DESC` (paginasi, search, `myRank`) |
| **Social** | `GET /api/leaderboard/streak` | Cookie JWT | Leaderboard berdasarkan `max_streak DESC, level DESC` (paginasi, search, `myRank`, `myMaxStreak`) |
| **Social** | `GET /api/players/:id/profile` | Cookie JWT | Profil publik pemain lain beserta statistik agregat |
| **Admin** | `POST /api/admin/banner/create` | Cookie JWT (`admin`) | Buat jadwal *Limited Banner* baru |
| **Admin** | `GET /api/admin/banners` | Cookie JWT (`admin`) | Lihat seluruh daftar *Limited Banner* |

---

## 4. Kebutuhan Fungsional

### 4.1 Modul Autentikasi dan Manajemen Sesi (`UC-01` s.d. `UC-04`)

#### `FR-AUTH-01`: Pengecekan Ketersediaan Username (`UC-01`)
- **Endpoint**: `GET /api/auth/check-username`
- **Deskripsi**: Sistem harus menyediakan pemeriksaan apakah suatu *username* belum digunakan pada tabel `users`.
- **Aturan**:
  1. Parameter query `username` wajib tidak kosong setelah di-*trim*; jika kosong, kembalikan status `400`.
  2. Pencarian bersifat sensitif terhadap kapitalisasi sesuai nilai hasil *trim* (`normalizeUsername`).
  3. Mengembalikan `{ available: true }` jika belum ada pengguna dengan username tersebut, atau `{ available: false }` jika sudah terdaftar.
  4. Dibatasi oleh `checkUsernameLimiter` (maksimum 30 permintaan per 5 menit per IP).

#### `FR-AUTH-02`: Registrasi Pengguna Baru (`UC-01`)
- **Endpoint**: `POST /api/auth/register`
- **Deskripsi**: Sistem harus memungkinkan pengguna baru mendaftarkan akun menggunakan `email`, `username`, dan `password`.
- **Aturan & Validasi**:
  1. Seluruh field (`email`, `username`, `password`) wajib diisi (`400` jika tidak lengkap).
  2. `email` dinormalisasi (*trim* + huruf kecil) dan wajib memenuhi pola `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` (`400` jika tidak valid).
  3. `username` di-*trim* dan wajib memenuhi pola `/^[A-Za-z0-9_]{3,50}$/` (`400` jika di luar 3–50 karakter atau mengandung karakter selain huruf, angka, dan *underscore*).
  4. `password` wajib bertipe string dengan panjang `>= 8` karakter (`400` jika kurang).
  5. Password di-hash menggunakan `bcryptjs` (default 12 *salt rounds*, dapat dikonfigurasi via `BCRYPT_ROUNDS` di lingkungan uji).
  6. Dalam satu transaksi database (`BEGIN`...`COMMIT`), sistem menyisipkan baris ke `users` (dengan nilai awal: `role = 'player'`, `gems = 1000`, `level = 1`, `exp = 0`, `shards = 0`, `standard_pity = 0`, `limited_pity = 0`, `limited_guaranteed = false`, `streak_shield = 0`, `email_verified_at = CURRENT_TIMESTAMP`), lalu membuat sesi refresh di `auth_sessions` dan menandatangani JWT akses.
  7. Pelanggaran keunikan PostgreSQL kode `23505` pada `users_email_key` atau `users_username_key` mengembalikan `409 Conflict` dengan pesan spesifik (`"Email sudah dipakai!"` atau `"Username sudah dipakai!"`).
  8. Saat sukses (`201 Created`), sistem menetapkan cookie `gambit_access_token` dan `gambit_refresh_token` serta mengembalikan objek `user` yang telah disanitasi.
  9. Dibatasi oleh `registerLimiter` (default 3 percobaan per 1 jam per IP).

#### `FR-AUTH-03`: Autentikasi / Login Pengguna (`UC-02`)
- **Endpoint**: `POST /api/auth/login`
- **Deskripsi**: Sistem harus mengautentikasi pengguna menggunakan `identifier` (berupa email atau username) dan `password`.
- **Aturan & Validasi**:
  1. `identifier` dan `password` wajib terisi (`400` jika kosong).
  2. Jika `identifier` cocok dengan pola email, sistem mencari berdasarkan kolom `email` (huruf kecil); jika tidak, berdasarkan kolom `username` (hasil *trim*).
  3. Jika pengguna tidak ditemukan, sistem mengembalikan pesan error generik `400` (`"Email/Username atau Password salah."`) untuk mencegah enumerasi akun.
  4. Jika `locked_until` masih berada di masa depan (`locked_until > now`), sistem menolak login dengan status `423 Locked` (`"Akun terkunci. Coba lagi nanti."`).
  5. Jika password salah:
     - `failed_login_count` bertambah 1.
     - Apabila `failed_login_count + 1 >= MAX_FAILED_LOGINS` (default `5`), sistem menyetel `locked_until = now + LOCKOUT_MINUTES` (default `15` menit), mereset `failed_login_count = 0`, dan mengembalikan `423 Locked`.
     - Jika belum mencapai batas, sistem menyimpan `failed_login_count` baru dan mengembalikan `400` generik.
  6. If the password is correct, the system resets `failed_login_count = 0`, removes `locked_until = NULL`, updates `last_login = CURRENT_DATE`, creates a new session in `auth_sessions`, sets the auth cookie, and returns `200 OK` along with sanitized `user` data.
  7. Dibatasi oleh `authLimiter` (maksimum 30 percobaan per 15 menit per IP).

#### `FR-AUTH-04`: Verifikasi Sesi Aktif, Rotasi Token, dan Logout (`UC-03`)
- **Endpoint**: `GET /api/auth/me`, `POST /api/auth/refresh`, `POST /api/auth/logout`
- **Deskripsi**: Sistem harus memverifikasi sesi akses, merotasi *refresh token*, mendeteksi penyalahgunaan token, dan mencabut sesi saat *logout*.
- **Aturan**:
  1. `GET /api/auth/me` memeriksa cookie `gambit_access_token` menggunakan `authenticateUser`. Token yang hilang, kedaluwarsa, tidak valid tanda tangannya, atau memiliki `sub <= 0` ditolak dengan `401 Unauthorized`. Jika valid, mengembalikan profil `user` tersanitasi (`200`).
  2. `POST /api/auth/refresh` membaca cookie `gambit_refresh_token` dan mengeksekusi `rotateSession` dalam transaksi dengan penguncian baris (`FOR UPDATE`):
     - Jika token tidak ada atau hash SHA-256 tidak ditemukan di `auth_sessions`, kembalikan `401`.
     - **Deteksi Reuse**: Jika sesi ditemukan dalam status `revoked_at IS NOT NULL`, sistem wajib mencabut **seluruh sesi aktif** milik `user_id` tersebut (`UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND revoked_at IS NULL`) dan mengembalikan `401` (`"Sesi tidak valid."`).
     - Jika sesi telah kedaluwarsa (`expires_at <= now`), tandai `revoked_at` dan kembalikan `401`.
     - Jika valid, buat baris sesi baru, tandai sesi lama `revoked_at = CURRENT_TIMESTAMP` dan `replaced_by_hash = <hash baru>`, lalu set cookie baru dan kembalikan `200`.
  3. `POST /api/auth/logout` mencabut baris sesi terkait di `auth_sessions` (jika cookie refresh ada) dan menghapus kedua cookie autentikasi (`clearAuthCookies`), mengembalikan `200`.

#### `FR-AUTH-05`: Pemulihan Kata Sandi — Forgot & Reset Password (`UC-04`)
- **Endpoint**: `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`
- **Deskripsi**: Sistem harus menyediakan alur pemulihan kata sandi tanpa membocorkan status keanggotaan email atau token mentah di respons publik.
- **Aturan**:
  1. `POST /api/auth/forgot-password` (dibatasi `forgotLimiter` 20 permintaan/15 menit):
     - Selalu mengembalikan `200` dengan pesan generik (`"Jika email terdaftar, tautan reset telah dikirim."`), baik email terdaftar maupun tidak.
     - Jika email valid dan terdaftar, sistem menandai seluruh token reset lama yang belum terpakai sebagai terpakai (`used_at = CURRENT_TIMESTAMP`), membuat token acak 32-byte (`base64url`), menyimpan hash SHA-256 ke `password_reset_tokens` dengan masa berlaku `PASSWORD_RESET_TTL_SECONDS`, dan memanggil `sendResetEmail` untuk mengirim tautan `${APP_ORIGIN}/reset-password?token=<rawToken>`.
     - Token mentah tidak boleh dikembalikan pada badan respons HTTP.
  2. `POST /api/auth/reset-password`:
     - Menerima `{ token, newPassword }` pada body (`400` jika kosong atau `newPassword < 8` karakter).
     - Memvalidasi `token_hash` di `password_reset_tokens` dengan syarat `used_at IS NULL AND expires_at > CURRENT_TIMESTAMP` (`FOR UPDATE`). Jika tidak ditemukan, kembalikan `400`.
     - Dalam satu transaksi, memperbarui `users.password_hash`, mengisi `password_reset_tokens.used_at = CURRENT_TIMESTAMP`, dan mencabut seluruh sesi aktif di `auth_sessions` milik pengguna tersebut.

---

### 4.2 Modul Daily Quest / Habits (`UC-05` s.d. `UC-09`)

#### `FR-QUEST-01`: Muat Dashboard dan Sinkronisasi Reset Harian (`UC-05`)
- **Endpoint**: `GET /api/dashboard`
- **Deskripsi**: Sistem harus menyajikan data profil lengkap pengguna, statistik agregat, dan daftar quest harian yang sudah disinkronkan untuk hari UTC berjalan.
- **Aturan**:
  1. Sebelum mengambil data, sistem menjalankan `resetDailyQuestsIfNeeded(userId)`:
     - Membandingkan `users.last_reset_date` dengan tanggal UTC hari ini (`YYYY-MM-DD`).
     - Jika berbeda, dalam satu transaksi sistem mereset seluruh quest milik pengguna yang berstatus `is_completed = true` menjadi `false`, membersihkan catatan `daily_activity` sebelum hari ini (`activity_date < todayStr`), dan menyetel `last_reset_date = CURRENT_DATE`.
  2. Jika `last_login` bukan hari ini, perbarui `last_login = CURRENT_DATE`.
  3. Menghitung dan mengembalikan `user` (tersanitasi + `inventory`, `leaderboardRank`, `totalPlayers`, `totalPulls`, `totalQuestsCompleted`, `activeDays`, `cosmeticsCount`) serta `habits` yang diurutkan berdasarkan `sort_order ASC, id ASC`.
  4. Pada frontend (`QuestSection`), pengguna dapat memfilter quest (`Active`, `Completed`, `All`) dan melakukan pencarian berbasis teks nama quest.

#### `FR-QUEST-02`: Pembuatan Daily Quest Baru (`UC-06`)
- **Endpoint**: `POST /api/habits`
- **Deskripsi**: Pengguna terautentikasi dapat menambahkan *Daily Quest* baru.
- **Aturan & Validasi**:
  1. `name` wajib diisi dan tidak boleh kosong/spasi saja (`400`).
  2. Panjang `name.trim()` maksimal `255` karakter (`400` jika melebihi).
  3. `sort_order` ditetapkan otomatis sebagai `COALESCE(MAX(sort_order), -1) + 1` untuk pengguna tersebut.
  4. Nilai awal: `is_completed = false`, `streak = 0`.
  5. Mengembalikan daftar `habits` terbaru milik pengguna (`200`).

#### `FR-QUEST-03`: Penyelesaian Daily Quest & Perhitungan Hadiah (`UC-07`)
- **Endpoint**: `POST /api/habits/:id/complete`
- **Deskripsi**: Pengguna dapat menandai *Daily Quest* sebagai selesai untuk hari ini dan menerima hadiah EXP dan Gems secara atomik.
- **Aturan Bisnis & Transaksi**:
  1. Validasi `id` sebagai bilangan bulat positif (`400` jika tidak valid).
  2. Jalankan `resetDailyQuestsIfNeeded(userId)`.
  3. Dalam transaksi DB (`FOR UPDATE` pada baris `habits` dan `users`):
     - Jika quest tidak ditemukan atau bukan milik `req.userId`, kembalikan `404`.
     - Jika `is_completed` sudah `true`, kembalikan `400` (`"Habit already completed today!"`).
  4. **Aturan Diminishing Returns** berdasarkan jumlah quest yang sudah berstatus `is_completed = true` hari ini (`completedToday`) sebelum penyelesaian ini:

     | Jumlah Quest Selesai Sebelumnya (`completedToday`) | Tier Reward | EXP Diperoleh | Gems Diperoleh |
     |---|---|---|---|
     | `0` s.d. `4` | `100%` | `+50 EXP` | `+30 Gems` |
     | `5` s.d. `9` | `50%` | `+25 EXP` | `+15 Gems` |
     | `>= 10` | `10%` | `+5 EXP` | `+3 Gems` |

  5. **Aturan Level Up**: Setiap `100 EXP` (`EXP_NEEDED = 100`) akan menaikkan `level` sebesar `1` dan mengurangi `exp` sebesar `100` (berulang melalui `while (exp >= 100)` jika EXP melebihi kelipatan 100).
  6. Menandai `habits.is_completed = true`, `completed_at = CURRENT_TIMESTAMP`, serta menambah `daily_activity.completed_count` untuk `CURRENT_DATE` (`ON CONFLICT (user_id, activity_date) DO UPDATE`).
  7. Mengembalikan `{ user, habits, rewardInfo: { earnedExp, earnedGems, tier } }`.

#### `FR-QUEST-04`: Pengurutan Ulang Daily Quest (`UC-08`)
- **Endpoint**: `POST /api/habits/reorder`
- **Deskripsi**: Pengguna dapat mengubah urutan tampilan quest secara atomik.
- **Aturan**:
  1. Field `habitIds` pada body wajib berupa *Array* (`400` jika bukan array).
  2. Dalam satu transaksi, memperbarui `sort_order = index` untuk setiap `id` dalam `habitIds` yang dimiliki `req.userId`.
  3. Mengembalikan daftar `habits` terbaru terurut berdasarkan `sort_order ASC, id ASC`.

#### `FR-QUEST-05`: Penghapusan Daily Quest (`UC-09`)
- **Endpoint**: `DELETE /api/habits/:id`
- **Deskripsi**: Pengguna dapat menghapus *Daily Quest* miliknya secara permanen.
- **Aturan**:
  1. Validasi `id` sebagai bilangan bulat positif (`400` jika tidak valid).
  2. Menghapus baris dari `habits` dengan klausa `WHERE id = $1 AND user_id = $2`.
  3. Jika `rowCount === 0` (tidak ada atau milik orang lain), kembalikan `404`.
  4. Jika berhasil, kembalikan daftar `habits` tersisa (`200`).

---

### 4.3 Modul Gacha dan Limited Banner (`UC-10`, `UC-15`)

#### `FR-GACHA-01`: Pemantauan Status Limited Banner (`UC-10`)
- **Endpoint**: `GET /api/banner/limited-status`
- **Deskripsi**: Sistem menyediakan informasi *Limited Banner* yang sedang aktif pada waktu saat ini (`start_date <= now < end_date` dan `is_active = true`).
- **Aturan**:
  1. Jika tidak ada banner aktif, kembalikan `isActive: false`, `currentBanner: null`, dan `nextBanner` (banner mendatang terdekat jika ada).
  2. Jika ada banner aktif, kembalikan detail banner (`id`, `name`, `rateUpItem`, `startDate`, `endDate`, `daysRemaining`, `hoursRemaining`, `timeRemaining`) serta `nextBanner` jika tersedia.

#### `FR-GACHA-02`: Eksekusi Gacha Pull (`UC-10`)
- **Endpoint**: `POST /api/gacha/pull`
- **Deskripsi**: Pengguna terautentikasi dapat menukar `50 Gems` untuk 1 kali penarikan kosmetik pada banner `standard` atau `limited`.
- **Aturan Bisnis & Transaksi** (`performGachaPull` dalam `BEGIN`...`COMMIT`, dilindungi `gachaLimiter` maks 50 pull/menit):
  1. Mengunci baris pengguna (`FOR UPDATE`). Jika `gems < 50`, batalkan transaksi dan kembalikan `400`.
  2. Kurangi `gems` pengguna sebesar `50`.
  3. Tambahkan counter pity sesuai `bannerType` (`standard_pity` atau `limited_pity`) sebesar `1`.
  4. **Penentuan Top-Tier (SSR)** (`HARD_PITY = 20`):
     - `isTopTier = true` apabila `pity >= 20` **atau** probabilitas acak `< 0.05` (5%).
     - Jika `isTopTier = true`, pity banner tersebut direset menjadi `0`:
       - **Banner `standard`**: Memilih secara acak item `SSR` yang bukan `shopOnly` dan bukan `limited` (`ssr_starforge`, `ssr_notepad`).
       - **Banner `limited`**: Jika `limited_guaranteed === true` atau probabilitas acak `< 0.5` (50%), pengguna memperoleh item *limited* (`ssr_matrix`), `limited_guaranteed` direset menjadi `false`, dan `bannerResult` bernilai `"limited_guaranteed"` atau `"limited_win"`. Jika kalah 50/50, pengguna memperoleh `SSR` standar acak, `limited_guaranteed` diset `true`, dan `bannerResult = "limited_lose"`.
     - Jika `isTopTier = false`:
       - Sub-roll menentukan rarity `R` (proporsi `0.7 / 0.95` ≈ 73,68%) atau `SR` (proporsi `0.25 / 0.95` ≈ 26,32%) dari item non-`shopOnly` dan non-`limited`.
  5. **Penanganan Duplikasi Item**:
     - Jika item belum ada di `inventory`, sisipkan ke `inventory`.
     - Jika item sudah dimiliki (`isDuplicate = true`), tambahkan **Shards** ke akun pengguna: `R = +5`, `SR = +15`, `SSR = +50`.
  6. Catat transaksi ke tabel `gacha_history` (`user_id`, `item_id`, `item_name`, `rarity`, `banner_type`).
  7. Kembalikan profil `user` terbaru, `pulledItem`, `isDuplicate`, `shardsEarned`, `isTopTierPull`, `isPityReward`, dan `bannerResult`.

#### `FR-ADM-01`: Manajemen Limited Banner oleh Admin (`UC-15`)
- **Endpoint**: `POST /api/admin/banner/create`, `GET /api/admin/banners`
- **Deskripsi**: Hanya pengguna dengan `role === 'admin'` yang berhak membuat dan mendaftar semua *Limited Banner*.
- **Aturan**:
  1. Jika `req.userId` tidak memiliki `role === 'admin'`, sistem wajib mengembalikan `403 Forbidden` (`"Akses ditolak: Hanya untuk Admin."`).
  2. Pada `POST /api/admin/banner/create`:
     - Input wajib: `name` (string non-kosong), `rateUpItemId` (string), `startDate` (tanggal valid), `durationDays` (integer `> 0`). Jika tidak valid, kembalikan `400`.
     - `endDate` dihitung otomatis sebagai `startDate + durationDays` hari.
     - Menyisipkan ke `limited_banners` dengan `is_active = true` dan mengembalikan data banner.
  3. Pada `GET /api/admin/banners`: Mengembalikan seluruh banner terurut `start_date DESC`.

---

### 4.4 Modul Inventory dan Shop (`UC-11`, `UC-12`)

#### `FR-INV-01`: Pemasangan dan Pelepasan Kosmetik (`UC-11`)
- **Endpoint**: `POST /api/gacha/equip`, `POST /api/gacha/unequip`
- **Deskripsi**: Pengguna dapat memasang item kosmetik yang dimilikinya ke slot tampilan (`equipped_border`, `equipped_font`, `equipped_theme`) atau melepasnya (`NULL`).
- **Aturan**:
  1. `itemId` wajib bertipe string tidak kosong (`400`).
  2. Pada `equip`, sistem memeriksa kepemilikan di tabel `inventory`; jika belum dimiliki, kembalikan `400` (`"You don't own this item yet!"`).
  3. Sistem memetakan `itemId` ke kolom slot masing-masing (lihat [Lampiran A](#lampiran-a-katalog-kosmetik-dan-pemetaan-slot)) dan memperbarui kolom tersebut di tabel `users` (atau mengisinya dengan `NULL` pada `unequip`).

#### `FR-SHOP-01`: Katalog Shop dan Penukaran Item (`UC-12`)
- **Endpoint**: `GET /api/shop/items`, `POST /api/shop/redeem`
- **Deskripsi**: Pengguna dapat melihat item kosmetik non-limited yang belum dimilikinya beserta harga *Shards*, lalu menukarkannya.
- **Aturan Harga & Penukaran**:
  1. Harga kosmetik reguler (`shopOnly` falsy): `R = 100 Shards`, `SR = 300 Shards`, `SSR = 800 Shards`.
  2. Harga kosmetik eksklusif Shop (`shopOnly: true`): `R = 150 Shards`, `SR = 450 Shards`, `SSR = 1200 Shards`.
  3. Item bertanda `limited: true` (`ssr_matrix`) tidak tersedia di Shop.
  4. `GET /api/shop/items` mengembalikan `shards` pengguna, daftar `items` yang belum dimiliki & non-limited, `ticketPrice` (`60`), dan `shieldPrice` (`120`).
  5. `POST /api/shop/redeem` berjalan dalam transaksi atomik (`FOR UPDATE`):
     - Validasi `itemId` ada di `COSMETIC_POOL` dan bukan `limited` (`400`).
     - Cek apakah pengguna sudah memiliki item di `inventory` (`400`).
     - Cek apakah `shards >= price` (`400` jika tidak cukup).
     - Kurangi `shards`, sisipkan item ke `inventory`, lalu kembalikan `user` terbaru dan `redeemedItem`.

#### `FR-SHOP-02`: Pembelian Booster — Gacha Ticket & Streak Shield (`UC-12`)
- **Endpoint**: `POST /api/shop/buy-ticket`, `POST /api/shop/buy-shield`
- **Deskripsi**: Pengguna dapat menukarkan *Shards* untuk membeli *Gacha Ticket* atau *Streak Shield*.
- **Aturan**:
  1. `POST /api/shop/buy-ticket` (dilindungi `gachaLimiter`):
     - Harga tetap `TICKET_PRICE = 60 Shards` (`400` jika `shards < 60`).
     - Dalam transaksi atomik, kurangi `60 Shards`, jalankan `performGachaPull(client, userId, "standard")`, dan catat ke `gacha_history` dengan `banner_type = "ticket"`.
  2. `POST /api/shop/buy-shield`:
     - Harga tetap `SHIELD_PRICE = 120 Shards` (`400` jika `shards < 120`).
     - Dalam transaksi atomik, kurangi `120 Shards` dan tambah `users.streak_shield` sebesar `1`.

---

### 4.5 Modul Aktivitas, Leaderboard, Showcase, dan Sistem (`UC-13`, `UC-14`, `UC-16`)

#### `FR-ACT-01`: Riwayat Aktivitas dan Heatmap (`UC-13`)
- **Endpoint**: `GET /api/activity-history`
- **Deskripsi**: Sistem menyediakan data penyelesaian harian untuk dirender sebagai *heatmap* aktivitas pada frontend.
- **Aturan**:
  1. Mengambil catatan dari `daily_activity` milik `req.userId` terurut `activity_date ASC`, diformat `YYYY-MM-DD`.
  2. Memetakan `completed_count` ke level intensitas (`0`–`4`):
     - `0` → level `0`
     - `1–2` → level `1`
     - `3–4` → level `2`
     - `5–9` → level `3`
     - `>= 10` → level `4`
  3. Frontend (`HabitHeatmap`) menyediakan tampilan mingguan (Senin–Minggu), bulanan (kalender bulan berjalan), dan tahunan (365 hari terakhir).

#### `FR-LB-01`: Leaderboard Level & Streak (`UC-14`)
- **Endpoint**: `GET /api/leaderboard/level`, `GET /api/leaderboard/streak`
- **Deskripsi**: Pengguna terautentikasi dapat melihat peringkat pemain berdasarkan Level/EXP atau Streak tertinggi.
- **Aturan**:
  1. Parameter query: `page` (default `1`, min `1`), `limit` (default `10`, rentang `1`–`50`), dan `search` (filter `ILIKE` pada `username`).
  2. `/api/leaderboard/level`: Mengurutkan berdasarkan `level DESC, exp DESC` serta menghitung `myRank` pemanggil API.
  3. `/api/leaderboard/streak`: Mengurutkan berdasarkan `MAX(habits.streak) DESC, level DESC` serta menghitung `myRank` dan `myMaxStreak` pemanggil API.
  4. Mengembalikan `{ leaderboard, page, limit, total, hasNextPage, myRank }` (dan `myMaxStreak` pada streak). Setiap baris hanya memuat field publik aman (`id`, `username`, `level`, `exp`, `last_login`, `max_streak`, `equipped_border`, `equipped_font`).

#### `FR-LB-02`: Inspeksi Profil Pemain & Ekspor Showcase Card (`UC-14`)
- **Endpoint**: `GET /api/players/:id/profile` dan komponen `ShowcaseModal.jsx`
- **Deskripsi**: Pengguna dapat melihat ringkasan profil pemain lain maupun membuka kartu *Showcase* miliknya sendiri atau pemain lain.
- **Aturan**:
  1. Parameter `:id` divalidasi dengan `parseId` (integer `> 0`; kembalikan `400` jika tidak valid, `404` jika pemain tidak ditemukan).
  2. Mengembalikan field profil publik beserta statistik agregat (`totalQuestsCompleted`, `activeDays`, `cosmeticsCount`, `totalPulls`). Field sensitif (`email`, `password_hash`, dll.) tidak disertakan.
  3. Pada modal *Showcase*, pengguna dapat menyalin UID pemain ke *clipboard* dan mengunduh kartu profil sebagai file gambar PNG (`<username>-showcase.png`) menggunakan `html-to-image`.

#### `FR-SYS-01`: Pemantauan Kesehatan Basis Data & PWA (`UC-16`)
- **Endpoint**: `GET /api/health/db` dan rute frontend `/db-status`
- **Deskripsi**: Sistem menyediakan halaman dan *endpoint* diagnostik koneksi basis data serta dukungan instalasi PWA.
- **Aturan**:
  1. `GET /api/health/db` mengeksekusi `SELECT 1` dengan header `Cache-Control: no-store`. Jika berhasil, kembalikan `200` `{ status: "connected" }`; jika gagal, kembalikan `503` `{ status: "disconnected" }`.
  2. Rute `/db-status` menampilkan status koneksi secara visual dan menyediakan tombol muat ulang pengecekan (*Check again*).
  3. Frontend mendaftarkan Service Worker (`/sw.js`) dan menyertakan `manifest.json` agar aplikasi memenuhi syarat instalasi PWA (`display: standalone`).

---

## 5. Kebutuhan Non-Fungsional

### 5.1 Keamanan (`NFR-SEC`)
- **`NFR-SEC-01` (Hashing Kata Sandi)**: Kata sandi wajib di-hash dengan `bcryptjs` (default `12` rounds di produksi) dan tidak pernah disimpan atau dikembalikan dalam bentuk plaintext.
- **`NFR-SEC-02` (Cookie & JWT)**: Access token berumur singkat (`ACCESS_TOKEN_TTL_SECONDS`, default `900` detik) ditandatangani dengan `HS256`; refresh token berukuran 32 byte acak disimpan hanya sebagai hash SHA-256 di `auth_sessions` dengan masa berlaku default 30 hari (`2592000` detik). Kedua token dikirim lewat cookie `HttpOnly`, `SameSite=Lax`, `Path=/`, dan `Secure=true` saat `NODE_ENV=production` (kecuali `COOKIE_SECURE=false`).
- **`NFR-SEC-03` (Proteksi CSRF & CORS)**: Permintaan pengubah status (`POST`, `PUT`, `PATCH`, `DELETE`) yang membawa header `Origin` wajib diverifikasi terhadap daftar origin yang diizinkan (`ALLOWED_ORIGINS` / `APP_ORIGIN`); origin tidak dikenal ditolak dengan `403 Forbidden`.
- **`NFR-SEC-04` (Sanitasi Data Pengguna)**: Helper `sanitizeUser` wajib menghapus seluruh atribut sensitif (`password_hash`, `failed_login_count`, `locked_until`, `refresh_token_hash`, `replaced_by_hash`, `revoked_at`, `used_at`, `token_hash`, `expires_at`) sebelum objek pengguna dikirim dalam respons API.
- **`NFR-SEC-05` (Anti-Enumerasi & Lockout)**: Respons gagal login (`POST /api/auth/login`) dan lupa kata sandi (`POST /api/auth/forgot-password`) wajib bersifat generik. Akun terkunci otomatis selama `LOCKOUT_MINUTES` (`15` menit) setelah `MAX_FAILED_LOGINS` (`5`) kali percobaan gagal.
- **`NFR-SEC-06` (Rate Limiting)**: Sistem membatasi laju permintaan pada endpoint sensitif (login/auth, registrasi, cek username, lupa password, dan *gacha pull*) dengan respons `429 Too Many Requests` (lihat [Lampiran B](#lampiran-b-konfigurasi-environment-dan-rate-limiting)).
- **`NFR-SEC-07` (Header Keamanan HTTP)**: Deployment Vercel (`vercel.json`) wajib menyertakan header `Content-Security-Policy` (`default-src 'self'`, `connect-src 'self' https://*.vercel-insights.com`, `frame-ancestors 'self'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, dan `Strict-Transport-Security`.
- **`NFR-SEC-08` (SQL Injection Prevention)**: Seluruh kueri SQL pada backend wajib menggunakan *parameterized queries* (`$1, $2, ...`) melalui pustaka `pg`.

### 5.2 Keandalan dan Integritas Data (`NFR-REL`)
- **`NFR-REL-01` (Atomisitas Transaksi)**: Seluruh operasi perubahan saldo, inventori, status penyelesaian quest, pengurutan quest, registrasi, rotasi sesi, dan reset password wajib dibungkus dalam transaksi SQL (`BEGIN` / `COMMIT` / `ROLLBACK`) dengan pelepasan koneksi di blok `finally`.
- **`NFR-REL-02` (Pencegahan Race Condition)**: Operasi yang membaca lalu memperbarui saldo (`gems`, `shards`), `pity`, status quest (`is_completed`), status inventori, sesi refresh, dan token reset wajib menggunakan penguncian baris pesimistik (`SELECT ... FOR UPDATE`).
- **`NFR-REL-03` (Constraint Basis Data)**: Basis data wajib menegakkan integritas melalui *foreign key* `ON DELETE CASCADE`, `CHECK` non-negatif (`gems >= 0`, `shards >= 0`, `exp >= 0`, `level >= 1`, `streak >= 0`, `streak_shield >= 0`), serta `CHECK (end_date > start_date)` pada banner.
- **`NFR-REL-04` (Graceful Shutdown)**: Pada eksekusi server non-serverless, sinyal `SIGTERM` dan `SIGINT` harus menutup HTTP server dan mengosongkan `pg.Pool` (`pool.end()`) secara bersih.

### 5.3 Kinerja dan Skalabilitas (`NFR-PERF`)
- **`NFR-PERF-01` (Batas Waktu Respons API)**: Berdasarkan skrip uji beban k6 (`automation-tests/performance-test.js`) pada beban bertahap hingga 50 *Virtual Users* (VUs), 95% permintaan HTTP (`p(95)`) ditargetkan selesai dalam `< 500 ms` dengan tingkat kegagalan non-429/5xx `< 1%`.
- **`NFR-PERF-02` (Pengindeksan Kueri)**: Kueri berfrekuensi tinggi (urut *habits*, peringkat *leaderboard*, riwayat *gacha*, riwayat aktivitas harian, banner aktif, sesi aktif, dan token reset) didukung indeks PostgreSQL khusus.
- **`NFR-PERF-03` (Optimistic UI)**: Frontend menerapkan pembaruan antarmuka optimistik pada penyelesaian quest dan pengurutan ulang quest, lalu menyelaraskan ulang dengan respons server sebagai sumber kebenaran (*source of truth*).

### 5.4 Usabilitas dan Aksesibilitas (`NFR-USE`)
- **`NFR-USE-01` (Desain Responsif)**: Antarmuka harus dapat digunakan dengan baik pada perangkat *mobile* maupun *desktop* (navigasi tab desktop dan *hamburger drawer* mobile).
- **`NFR-USE-02` (Umpan Balik Interaktif)**: Setiap aksi pengguna (penyelesaian quest, naik level, error validasi, *gacha pull*) harus memberikan umpan balik visual (notifikasi *toast*, animasi, indikator loading) dan opsional umpan balik audio.
- **`NFR-USE-03` (Instalabilitas PWA)**: Aplikasi menyediakan ikon `192x192` dan `512x512` serta konfigurasi *standalone* sehingga dapat dipasang ke layar utama perangkat.

### 5.5 Pemeliharaan dan Portabilitas (`NFR-MNT`)
- **`NFR-MNT-01` (Migrasi & Seed Idempoten)**: Perubahan skema dikelola secara berurutan dan tercatat di tabel `schema_migrations` (`npm run db:migrate`); skrip `npm run db:seed` bersifat idempoten dengan `pg_advisory_xact_lock` dan hanya membuat akun demo (`demo@gambit.local`) di luar `NODE_ENV=production`.
- **`NFR-MNT-02` (Kontainerisasi)**: Layanan backend dilengkapi `server/Dockerfile` berbasis `node:20-alpine` dengan `npm ci --omit=dev` untuk portabilitas deployment.

---

## 6. Model Data dan Skema Basis Data

Skema basis data didefinisikan dalam [server/db/migrations/001_initial_schema.sql](server/db/migrations/001_initial_schema.sql) (ditambah tabel pelacakan migrasi `public.schema_migrations` yang dibuat oleh `server/db/migrate.js`).

### 6.1 Diagram Hubungan Entitas (ERD)

```mermaid
erDiagram
    users ||--o{ habits : "owns"
    users ||--o{ inventory : "owns"
    users ||--o{ gacha_history : "records"
    users ||--o{ daily_activity : "tracks"
    users ||--o{ auth_sessions : "maintains"
    users ||--o{ password_reset_tokens : "requests"

    users {
        serial id PK
        varchar50 username UK
        text email UK
        text password_hash
        timestamptz email_verified_at
        integer failed_login_count
        timestamptz locked_until
        text role
        integer gems
        integer level
        integer exp
        date last_login
        text equipped_border
        text equipped_font
        text equipped_theme
        integer standard_pity
        integer limited_pity
        boolean limited_guaranteed
        integer shards
        date last_reset_date
        integer streak_shield
        timestamptz created_at
        timestamptz updated_at
    }

    habits {
        serial id PK
        integer user_id FK
        varchar255 name
        boolean is_completed
        timestamptz completed_at
        integer streak
        integer sort_order
        timestamptz created_at
    }

    inventory {
        integer user_id PK,FK
        text item_id PK
        timestamptz acquired_at
    }

    gacha_history {
        serial id PK
        integer user_id FK
        text item_id
        text item_name
        text rarity
        text banner_type
        timestamptz pulled_at
    }

    daily_activity {
        serial id PK
        integer user_id FK
        date activity_date
        integer completed_count
    }

    limited_banners {
        serial id PK
        text name
        text rate_up_item_id
        timestamptz start_date
        timestamptz end_date
        boolean is_active
        timestamptz created_at
    }

    auth_sessions {
        serial id PK
        integer user_id FK
        text refresh_token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
        text replaced_by_hash
        timestamptz created_at
    }

    password_reset_tokens {
        serial id PK
        integer user_id FK
        text token_hash UK
        timestamptz expires_at
        timestamptz used_at
        timestamptz created_at
    }
```

### 6.2 Ringkasan Tabel, Constraint, dan Indeks

| Tabel | Kunci Utama & Unik | Constraint & Indeks Penting |
|---|---|---|
| `public.users` | PK `id`; UK `username`, `email` (`users_email_key`) | `CHECK`: `failed_login_count >= 0`, `gems >= 0`, `level >= 1`, `exp >= 0`, `standard_pity >= 0`, `limited_pity >= 0`, `shards >= 0`, `streak_shield >= 0`. Indeks `users_leaderboard_idx (level DESC, exp DESC)`. |
| `public.habits` | PK `id`; FK `user_id -> users(id) ON DELETE CASCADE` | `CHECK (streak >= 0)`. Indeks `habits_user_sort_idx (user_id, sort_order, id)`. |
| `public.inventory` | Composite PK `(user_id, item_id)`; FK `user_id -> users(id) ON DELETE CASCADE` | Mencegah duplikasi baris kepemilikan item per pengguna. |
| `public.gacha_history` | PK `id`; FK `user_id -> users(id) ON DELETE CASCADE` | Indeks `gacha_history_user_idx (user_id)`. |
| `public.daily_activity` | PK `id`; UK `(user_id, activity_date)`; FK `user_id -> users(id) ON DELETE CASCADE` | `CHECK (completed_count >= 0)`. Indeks `daily_activity_user_date_idx (user_id, activity_date)`. |
| `public.limited_banners` | PK `id` | `CHECK (end_date > start_date)`. Indeks parsial `limited_banners_active_start_idx (start_date) WHERE is_active = TRUE`. |
| `public.auth_sessions` | PK `id`; UK `refresh_token_hash`; FK `user_id -> users(id) ON DELETE CASCADE` | Indeks parsial `auth_sessions_user_active_idx (user_id) WHERE revoked_at IS NULL`. |
| `public.password_reset_tokens` | PK `id`; UK `token_hash`; FK `user_id -> users(id) ON DELETE CASCADE` | Indeks `password_reset_tokens_user_idx (user_id)`. |
| `public.schema_migrations` | PK `name` | Mencatat berkas migrasi SQL yang telah diterapkan. |

---

## 7. Matriks Keterlacakan (Traceability Matrix)

Tabel berikut memetakan *Use Case* (`UC-01` s.d. `UC-16`) terhadap ID Kebutuhan SRS, komponen/endpoint implementasi, serta kasus uji pada [server/tests/server.test.js](server/tests/server.test.js) dan [automation-tests/functional-e2e.spec.js](automation-tests/functional-e2e.spec.js).

| Use Case | Requirement ID | Endpoint / Komponen Terkait | Test Case E2E (Playwright) | Unit Test Backend (Jest) |
|---|---|---|---|---|
| **UC-01** (Registrasi) | `FR-AUTH-01`, `FR-AUTH-02`, `NFR-SEC-01`, `NFR-SEC-04` | `GET /api/auth/check-username`, `POST /api/auth/register`, `RegisterPage.jsx` | `TC-01` s.d. `TC-05` | `server.test.js` lines 69–86, 104–165 |
| **UC-02** (Login & Lockout) | `FR-AUTH-03`, `NFR-SEC-05`, `NFR-SEC-06` | `POST /api/auth/login`, `LoginPage.jsx` | `TC-06` s.d. `TC-09` | `server.test.js` lines 87–95, 166–219 |
| **UC-03** (Sesi, Refresh, Logout) | `FR-AUTH-04`, `NFR-SEC-02` | `GET /api/auth/me`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `AuthContext.jsx` | `TC-10` s.d. `TC-12` | `server.test.js` lines 220–268, 610–674 |
| **UC-04** (Lupa & Reset Password) | `FR-AUTH-05`, `NFR-SEC-01`, `NFR-SEC-05` | `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `ForgotPasswordPage.jsx`, `ResetPasswordPage.jsx` | `TC-13` s.d. `TC-15` | `server.test.js` lines 96–103, 269–336 |
| **UC-05** (Dashboard & Filter Quest) | `FR-QUEST-01` | `GET /api/dashboard`, `QuestSection.jsx` | `TC-16` | Tersirat pada alur `dashboard` / reset harian |
| **UC-06** (Tambah Quest) | `FR-QUEST-02` | `POST /api/habits`, `QuestSection.jsx` | `TC-17`, `TC-18` | `server.test.js` lines 337–372 |
| **UC-07** (Selesaikan Quest & Reward) | `FR-QUEST-03`, `NFR-REL-01`, `NFR-REL-02` | `POST /api/habits/:id/complete`, `App.jsx`, `QuestSection.jsx` | `TC-19` s.d. `TC-21` | `server.test.js` lines 406–462 |
| **UC-08** (Reorder Quest) | `FR-QUEST-04`, `NFR-REL-01` | `POST /api/habits/reorder`, `QuestSection.jsx` | `TC-22`, `TC-23` | `server.test.js` lines 592–609 |
| **UC-09** (Hapus Quest) | `FR-QUEST-05` | `DELETE /api/habits/:id`, `QuestSection.jsx` | `TC-24` | `server.test.js` lines 583–591 |
| **UC-10** (Gacha & Banner Status) | `FR-GACHA-01`, `FR-GACHA-02`, `NFR-REL-02` | `GET /api/banner/limited-status`, `POST /api/gacha/pull`, `BannerOverlay.jsx`, `GachaOverlay.jsx` | `TC-25` s.d. `TC-27` | `server.test.js` lines 373–388, 463–488 |
| **UC-11** (Inventory & Equip/Unequip) | `FR-INV-01` | `POST /api/gacha/equip`, `POST /api/gacha/unequip`, `InventorySection.jsx`, `ItemIndex.jsx` | `TC-28`, `TC-29` | `server.test.js` lines 537–564 |
| **UC-12** (Shop & Boosters) | `FR-SHOP-01`, `FR-SHOP-02`, `NFR-REL-02` | `GET /api/shop/items`, `POST /api/shop/redeem`, `POST /api/shop/buy-ticket`, `POST /api/shop/buy-shield`, `ShopSection.jsx` | `TC-30`, `TC-31` | `server.test.js` lines 389–405, 489–536 |
| **UC-13** (Activity Heatmap) | `FR-ACT-01` | `GET /api/activity-history`, `HabitHeatmap.jsx` | `TC-32` | — (tercakup E2E Playwright) |
| **UC-14** (Leaderboard & Showcase) | `FR-LB-01`, `FR-LB-02`, `NFR-SEC-04` | `GET /api/leaderboard/level`, `GET /api/leaderboard/streak`, `GET /api/players/:id/profile`, `LearderboardSection.jsx`, `ShowcaseModal.jsx` | `TC-33`, `TC-34` | `server.test.js` lines 675–772 |
| **UC-15** (Admin Limited Banner) | `FR-ADM-01` | `POST /api/admin/banner/create`, `GET /api/admin/banners` | `TC-35` | `server.test.js` lines 565–582 |
| **UC-16** (Health Check DB & Status) | `FR-SYS-01` | `GET /api/health/db`, `GET /`, `DatabaseStatusPage.jsx` | `TC-36` | `server.test.js` lines 47–68 |

---

## Lampiran A: Katalog Kosmetik dan Pemetaan Slot

Berdasarkan konstanta `COSMETIC_POOL` dan rute `equip`/`unequip` pada [server/server.js](server/server.js):

| `item_id` | Nama Item | Rarity | Sumber Perolehan | Nilai Duplikat | Harga Shop | Kolom Slot `users` |
|---|---|---|---|---|---|---|
| `r_blue` | `🔵 Cyan Border` | `R` | Gacha & Shop | `5 Shards` | `100 Shards` | `equipped_border` |
| `r_pink` | `🌸 Pink Text Font` | `R` | Gacha & Shop | `5 Shards` | `100 Shards` | `equipped_font` |
| `sr_dark` | `🌙 Obsidian Dark Mode Theme` | `SR` | Gacha & Shop | `15 Shards` | `300 Shards` | `equipped_theme` |
| `sr_gold` | `👑 Golden Name Tag` | `SR` | Gacha & Shop | `15 Shards` | `300 Shards` | `equipped_font` |
| `ssr_starforge` | `✨ Starforge Celestial Theme` | `SSR` | Gacha & Shop | `50 Shards` | `800 Shards` | `equipped_theme` |
| `ssr_notepad` | `📝 Notepad Theme` | `SSR` | Gacha & Shop | `50 Shards` | `800 Shards` | `equipped_theme` |
| `ssr_matrix` | `👾 Animated Cyberpunk Matrix BG` | `SSR` | *Limited Banner* saja (`limited: true`) | `50 Shards` | Tidak dijual | `equipped_theme` |
| `shop_aurora` | `🌌 Aurora Dream Theme` | `SR` | *Shop* saja (`shopOnly: true`) | — | `450 Shards` | `equipped_theme` |
| `shop_crown` | `💎 Diamond Crown Tag` | `SSR` | *Shop* saja (`shopOnly: true`) | — | `1200 Shards` | `equipped_font` |

---

## Lampiran B: Konfigurasi Environment dan Rate Limiting

### B.1 Variabel Environment Server
Sesuai [.env.example](.env.example), [README.md](README.md), dan [server/routes/auth.js](server/routes/auth.js):

| Variabel | Wajib | Default | Deskripsi |
|---|---|---|---|
| `DATABASE_URL` | Ya | — | Connection string PostgreSQL 14+ |
| `JWT_ACCESS_SECRET` | Ya | — | Secret penandatanganan JWT akses (`HS256`) |
| `SESSION_SECRET` | Ya | — | Secret sesi server |
| `DATABASE_SSL_CA` | Tidak | — | Sertifikat CA opsional saat `NODE_ENV=production` |
| `COOKIE_SECURE` | Tidak | `true` (prod) / `false` (dev) | Flag `Secure` pada cookie auth |
| `ACCESS_TOKEN_TTL_SECONDS` | Tidak | `900` | Masa berlaku access token (15 menit) |
| `REFRESH_TOKEN_TTL_SECONDS` | Tidak | `2592000` | Masa berlaku refresh token (30 hari) |
| `PASSWORD_RESET_TTL_SECONDS` | Tidak | `3600000` | Masa berlaku token reset password |
| `MAX_FAILED_LOGINS` | Tidak | `5` | Batas gagal login sebelum akun terkunci |
| `LOCKOUT_MINUTES` | Tidak | `15` | Durasi penguncian akun dalam menit |
| `APP_ORIGIN` | Tidak | — | Origin frontend yang diizinkan untuk CSRF & link reset |
| `REGISTER_RATE_LIMIT_MAX` | Tidak | `3` | Maksimal percobaan register per jendela waktu |
| `REGISTER_RATE_LIMIT_WINDOW_MS` | Tidak | `3600000` | Jendela waktu rate limit register (1 jam) |
| `LOGIN_RATE_LIMIT_MAX` | Tidak | `30` | Maksimal percobaan login per jendela waktu |
| `LOGIN_RATE_LIMIT_WINDOW_MS` | Tidak | `900000` | Jendela waktu rate limit login (15 menit) |
| `PORT` | Tidak | `5000` | Port HTTP server Express |
| `DISABLE_RATE_LIMIT` | Tidak | `false` | Menonaktifkan rate limiter saat pengujian otomatis (`"true"`) |
| `BCRYPT_ROUNDS` | Tidak | `12` | Cost factor hashing bcryptjs |

### B.2 Kebijakan Rate Limiting Aktif

| Limiter | Endpoint | Jendela Waktu | Batas Maksimum |
|---|---|---|---|
| `authLimiter` | `POST /api/auth/login` | `LOGIN_RATE_LIMIT_WINDOW_MS` (default 15 menit) | `LOGIN_RATE_LIMIT_MAX` / IP (default 30) |
| `registerLimiter` | `POST /api/auth/register` | 1 jam (`REGISTER_RATE_LIMIT_WINDOW_MS`) | 3 permintaan / IP (`REGISTER_RATE_LIMIT_MAX`) |
| `checkUsernameLimiter` | `GET /api/auth/check-username` | 5 menit | 30 permintaan / IP |
| `forgotLimiter` | `POST /api/auth/forgot-password` | 15 menit | 20 permintaan / IP |
| `gachaLimiter` | `POST /api/gacha/pull`, `POST /api/shop/buy-ticket` | 1 menit | 50 permintaan / IP |
