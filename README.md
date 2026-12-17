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
    LOGIN_RATE_LIMIT_MAX=30
    LOGIN_RATE_LIMIT_WINDOW_MS=900000
    REGISTER_RATE_LIMIT_MAX=3
    REGISTER_RATE_LIMIT_WINDOW_MS=3600000
    ```
    `LOGIN_RATE_LIMIT_MAX` dan `LOGIN_RATE_LIMIT_WINDOW_MS` mengatur jumlah percobaan login dan jendela waktunya dalam milidetik. Nilai defaultnya masing-masing `30` dan `900000` (15 menit). `REGISTER_RATE_LIMIT_MAX` mengatur jumlah percobaan register per IP dan `REGISTER_RATE_LIMIT_WINDOW_MS` mengatur jendela waktunya. Nilai default register adalah `3` dan `3600000` (1 jam). Jangan commit `.env`.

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

### Deployment (Azure App Service, single Docker image)

Image menggabungkan Vite client dan Express API; Express menyajikan keduanya pada origin yang sama, sehingga cookie auth tetap `SameSite=Lax`. Build dari root repository karena Dockerfile perlu mengakses folder `client` dan `server`.

Prasyarat: Azure CLI sudah login (`az login`), subscription aktif, dan Azure Database for PostgreSQL Flexible Server sudah dibuat (PostgreSQL 14+). Pilih region yang sama untuk resource Azure. Perintah berikut menggunakan PowerShell:

```powershell
$location = "southeastasia"
$resourceGroup = "rg-gambit"
$registry = "gambitacr<angka-unik>"
$plan = "asp-gambit"
$app = "gambit-web-<nama-unik>"

az group create --name $resourceGroup --location $location
az acr create --resource-group $resourceGroup --name $registry --sku Basic --admin-enabled false

# Jalankan dari root repository. ACR membangun image di cloud, jadi Docker Desktop lokal tidak diperlukan.
az acr build --registry $registry --image gambit:latest --file server/Dockerfile .

az appservice plan create --resource-group $resourceGroup --name $plan --is-linux --sku B1
az webapp create --resource-group $resourceGroup --plan $plan --name $app `
  --deployment-container-image-name "$registry.azurecr.io/gambit:latest"

# Izinkan Web App menarik image dari ACR tanpa menyimpan password registry.
az webapp identity assign --resource-group $resourceGroup --name $app
$principalId = az webapp identity show --resource-group $resourceGroup --name $app --query principalId --output tsv
$registryId = az acr show --resource-group $resourceGroup --name $registry --query id --output tsv
az role assignment create --assignee $principalId --scope $registryId --role AcrPull
az webapp config set --resource-group $resourceGroup --name $app `
  --generic-configurations '{"acrUseManagedIdentityCreds": true}'

az webapp config appsettings set --resource-group $resourceGroup --name $app --settings `
  NODE_ENV=production PORT=5000 WEBSITES_PORT=5000 COOKIE_SECURE=true `
  "APP_ORIGIN=https://$app.azurewebsites.net"
az webapp restart --resource-group $resourceGroup --name $app
```

Di **Web App > Settings > Environment variables**, tambahkan `DATABASE_URL`, `JWT_ACCESS_SECRET`, dan `SESSION_SECRET` sebagai server-side settings (jangan gunakan prefix `VITE_`). Buat dua secret auth acak yang berbeda. Untuk PostgreSQL, gunakan connection string dengan `sslmode=require`; tambahkan `DATABASE_SSL_CA` hanya jika CA khusus diperlukan. Tambahkan `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, dan `EMAIL_FROM` jika reset password harus mengirim email.

Atur networking PostgreSQL agar hanya menerima koneksi dari outbound IP Web App (terlihat di **Web App > Properties > Outbound IP addresses**) dan IP lokal sementara saat menjalankan migrasi. Jangan membuka database ke semua alamat publik. Untuk produksi, private networking/VNet lebih baik jika tersedia.

Sebelum traffic masuk, isi `DATABASE_URL` lokal di `.env` root dengan database Azure lalu jalankan `cd server; npm ci; npm run db:migrate`. Jalankan `npm run db:seed` hanya bila menginginkan banner contoh. Hapus rule firewall IP lokal setelah migrasi. Setelah Web App restart, periksa `https://<app-name>.azurewebsites.net/api/health/db`; status harus `connected`. Aktifkan Health check pada Web App dengan path `/api/health/db`.

Untuk update aplikasi, dari root repository jalankan ulang `az acr build --registry $registry --image gambit:latest --file server/Dockerfile .`, lalu restart Web App. Jangan memasukkan `.env` atau secret ke Docker image; `.dockerignore` mengecualikannya.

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

