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
<!-- ## Help

Any advise for common problems or issues.
```
command to run if program contains helper info
``` -->

## Authors

Contributors names and contact info

* @arpusauri

## Version History

For detailed release notes, full patch history, and updates for every version - see the [releases page](https://github.com/arpusauri/habit-daily-quest/releases).

## License

This project is licensed under the MIT License - see the [LICENSE.md](https://github.com/arpusauri/habit-daily-quest/blob/main/LICENSE.md) file for details.

<!-- ## Acknowledgments -->

