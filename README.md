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
2. **Setup Backend:**
   * Masuk ke folder `server` dan instal seluruh dependensi (`express`, `pg`, `cors`, `dotenv`, `@supabase/supabase-js`, `express-rate-limit`):
     ```bash
     npm install
     ```
   * Buat file `.env` di folder `server/` dan masukkan kredensial PostgreSQL serta Supabase kamu:
     ```env
     PORT=5000
     DATABASE_URL=string_koneksi_postgresql_kamu
     SUPABASE_URL=https://your-project.supabase.co
     SUPABASE_ANON_KEY=your_supabase_anon_key
     SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
     ```
3. **Setup Frontend:**
   * Masuk ke folder `client` dan instal dependensi UI (framework Tailwind CSS v4 sudah langsung termasuk di dalamnya):
     ```bash
     npm install
     ```
   * Buat file `.env` di folder `client/`:
     ```env
     VITE_SUPABASE_URL=https://your-project.supabase.co
     VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
     VITE_API_URL=http://localhost:5000
     ```

### Executing program

1. Jalankan client:
   ```bash
   npm run dev
   ```
2. Jalankan server:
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

