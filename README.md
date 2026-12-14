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
    DATABASE_URL=string_koneksi_postgresql_kamu
    SUPABASE_URL=https://your-project.supabase.co
    SUPABASE_ANON_KEY=your_supabase_publishable_or_anon_key
    SUPABASE_SERVICE_ROLE_KEY=your_supabase_secret_key
    VITE_SUPABASE_URL=https://your-project.supabase.co
    VITE_SUPABASE_ANON_KEY=your_supabase_publishable_or_anon_key
    PORT=5000
    REGISTER_RATE_LIMIT_MAX=3
    REGISTER_RATE_LIMIT_WINDOW_MS=3600000
    ```
    `REGISTER_RATE_LIMIT_MAX` mengatur jumlah percobaan register per IP dan `REGISTER_RATE_LIMIT_WINDOW_MS` mengatur jendela waktunya dalam milidetik. Nilai defaultnya masing-masing `3` dan `3600000` (1 jam). Jangan commit `.env`. `SUPABASE_SERVICE_ROLE_KEY` hanya digunakan backend dan tidak boleh diberi prefix `VITE_`.
3. **Setup database:**
    * Masuk ke folder `server`, instal dependensi, lalu jalankan migration dan seed:
     ```bash
       cd server
     npm install
       npm run db:migrate
       npm run db:seed
     ```
    * Migration membuat tabel dan kebijakan akses. Seed menambahkan contoh Limited Banner selama 30 hari; jalankan hanya jika ingin data contoh tersebut.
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

