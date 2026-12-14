# Gambit

Gambit adalah sebuah sistem tracker habit yang menerapkan unsur gamify, gambit menjadikan habit mu menjadi daily quest, yang bisa kamu selesaikan untuk mendapatkan mata uang untuk mendapatkan cosmetic yang langka.

## Description

Gambit dirancang untuk meningkatkan produktivitas personal dengan menjembatani rutinitas harian dan sistem penghargaan (reward system) RPG yang adiktif. Pengguna dapat menyelesaikan "Daily Quest" (kebiasaan/habit) yang telah disesuaikan untuk mendapatkan Gems (`💎`), yang kemudian digunakan sebagai mata uang utama untuk melakukan *pull* gacha dari kumpulan hadiah yang tersedia. 

## Getting Started

### Dependencies

* **Frontend:** Node.js (v18 atau lebih tinggi), package manager seperti npm/pnpm/yarn.
* **Backend:** Node.js (v20 atau lebih tinggi) dengan framework Express.
* **Database:** PostgreSQL (v14 atau lebih tinggi).
* **Jaringan & OS:** Browser modern desktop atau mobile.

### Installing

1. Clone repositori ini ke komputer lokalmu.
2. Buat satu file `.env` di root repositori:
    ```env
    DATABASE_URL=postgresql://app_user:password@server.postgres.database.azure.com:5432/gambit?sslmode=require
    DATABASE_SSL_CA=
    JWT_ACCESS_SECRET=strong-random-secret
    SESSION_SECRET=strong-random-secret
    COOKIE_DOMAIN=
    COOKIE_SECURE=true
    ACCESS_TOKEN_TTL_SECONDS=900
    REFRESH_TOKEN_TTL_SECONDS=2592000
    PASSWORD_RESET_TTL_SECONDS=3600000
    MAX_FAILED_LOGINS=5
    LOCKOUT_MINUTES=15
    APP_ORIGIN=http://localhost:5173
    EMAIL_FROM=noreply@example.com
    SMTP_HOST=
    SMTP_PORT=
    SMTP_USER=
    SMTP_PASSWORD=
    PORT=5000
    REGISTER_RATE_LIMIT_MAX=3
    REGISTER_RATE_LIMIT_WINDOW_MS=3600000
    ```
    `REGISTER_RATE_LIMIT_MAX` mengatur jumlah percobaan register per IP dan `REGISTER_RATE_LIMIT_WINDOW_MS` mengatur jendela waktunya dalam milidetik. Nilai defaultnya masing-masing `3` dan `3600000` (1 jam). Jangan commit `.env`.

    Variabel `JWT_ACCESS_SECRET`, `SESSION_SECRET`, dan kredensial database hanya digunakan backend dan tidak boleh diberi prefix `VITE_`. Untuk Azure PostgreSQL, pastikan SSL aktif (`sslmode=require`); jika verifikasi sertifikat memerlukan CA, isi `DATABASE_SSL_CA` dengan isi CA. Di development, `NODE_ENV` bukan `production` akan menonaktifkan verifikasi SSL untuk kemudahan lokal.
    Akun demo (`demo@gambit.local` / `Dem0Pass!23`) hanya dibuat oleh `npm run db:seed` saat `NODE_ENV !== "production"` untuk keperluan pengujian manual.
3. **Setup database:**
    * Masuk ke folder `server`, instal dependensi, lalu jalankan migration dan seed:
     ```bash
       cd server
     npm install
       npm run db:migrate
       npm run db:seed
     ```
    * Migration membuat tabel (termasuk tabel autentikasi `auth_sessions` dan `password_reset_tokens`); seed menambahkan contoh Limited Banner selama 30 hari dan (di luar production) akun demo. Jalankan hanya jika ingin data contoh tersebut.
4. **Setup Frontend:**
   * Masuk ke folder `client` dan instal dependensi UI (framework Tailwind CSS v4 sudah langsung termasuk di dalamnya):
     ```bash
       cd ../client
     npm install
     ```

### Executing program

1. Jalankan client:
   ```bash
   npm run dev
   ```
2. Jalankan server dari folder `server`:
   ```bash
   npm start
   ```
3. Jalankan unit test backend (Jest + Supertest dengan mock DB & Auth):
   ```bash
   cd server
   npm test -- --coverage
   ```

## Custom Authentication & Deployment

Autentikasi sudah tidak memakai Supabase. Server menegakkan sesi berbasis cookie HTTP-only + JWT akses singkat dan refresh token rotasi (hash di PostgreSQL).

- Alur: `register` / `login` (email atau username) → cookie `gambit_access_token` (singkat, default 900s) & `gambit_refresh_token` (30 hari, di-hash SHA-256 di `auth_sessions`). `refresh` memutar token; penggunaan token refresh yang sudah di-revoke membatalkan seluruh keluarga sesi. `logout` membatalkan sesi aktif dan menghapus cookie.
- Password disimpan dengan `bcryptjs`. Lupa password: `forgot-password` selalu menjawab generik (anti-enumerasi), membuat token sekali pakai (di-hash, TTL `PASSWORD_RESET_TTL_SECONDS`), dan mengirim tautan lewat SMTP (atau dicetak ke log/file di dev). `reset-password` menerima `{ token, newPassword }` di body, memperbarui password, menandai token dipakai, dan membatalkan semua sesi.
- Kunci: `JWT_ACCESS_SECRET`, `SESSION_SECRET`, `DATABASE_URL` (dan opsional `DATABASE_SSL_CA`) hanya di sisi server — jangan beri prefix `VITE_`.
- Kode auth terpisah di `server/auth/` (password, tokens, cookies, middleware, refresh, sanitize, validation, mail) dan rute di `server/routes/auth.js`.
- Akun demo (`demo@gambit.local` / `Dem0Pass!23`) hanya dibuat oleh `npm run db:seed` saat `NODE_ENV !== "production"`.

### Deployment (Vercel, single project)

- `vercel.json` menjalankan client (Vite) dan server (Express) sebagai services di dalam satu project, dengan rewrite same-origin `/api/(.*)` → service `server`. Karena begitu, cookie bersifat same-origin dan cocok dengan `SameSite=Lax`.
- CSP tidak lagi merujuk ke domain Supabase (`connect-src 'self'` + vercel insights).
- Set variabel di lingkungan Vercel untuk service `server` (bukan client): `DATABASE_URL`, `JWT_ACCESS_SECRET`, `SESSION_SECRET`, `APP_ORIGIN`, `COOKIE_SECURE=true`, dan `SMTP_*` bila dipakai.

### Migration & seed

```bash
cd server
npm run db:migrate   # terapkan server/db/migrations/*.sql secara berurutan, transaksional
npm run db:seed      # tambahkan banner contoh + (non-prod) akun demo
```

Migranasi dibuat untuk PostgreSQL 14+ (termasuk Azure Database for PostgreSQL Flexible Server). Aktifkan SSL (`sslmode=require`); jika verifikasi sertifikat meminta CA, isi `DATABASE_SSL_CA`. Di development, SSL verifikasi dinonaktifkan.


## Authors

Contributors names and contact info

* @arpusauri

## Version History

For detailed release notes, full patch history, and updates for every version - see the [releases page](https://github.com/arpusauri/habit-daily-quest/releases).

## License

This project is licensed under the MIT License - see the [LICENSE.md](https://github.com/arpusauri/habit-daily-quest/blob/main/LICENSE.md) file for details.

<!-- ## Acknowledgments -->

