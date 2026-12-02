# AutoRent

AutoRent adalah aplikasi web untuk katalog dan penyewaan kendaraan, dengan dashboard admin untuk mengelola armada, transaksi, servis, dan laporan. Aplikasi ini dibuat menggunakan React dan TypeScript, Express, MySQL, Firebase Authentication, serta fitur rekomendasi dan chat berbantuan AI.

> **Status integrasi:** Alur pembayaran di aplikasi adalah simulasi, bukan integrasi payment gateway. Fitur KYC dan AI perlu diuji dengan konfigurasi layanan yang benar sebelum digunakan. Jangan gunakan data pelanggan atau identitas nyata untuk demo.

## Fitur

### Pelanggan

- Menjelajahi armada tersedia dan menyaring berdasarkan kategori serta tarif.
- Melihat detail kendaraan dan memilih tanggal serta paket sewa Daily, Weekly, atau Monthly.
- Masuk melalui Google Sign-In dengan Firebase Authentication.
- Mengisi profil dan mengikuti alur pemindaian/verifikasi identitas yang tersedia pada aplikasi.
- Melihat pemesanan, notifikasi, dan riwayat sewa.
- Meminta rekomendasi armada atau bertanya melalui AutoRent AI.
- Melihat alur pembayaran simulasi, termasuk pilihan QRIS dan Virtual Account.

### Admin

- Mengelola armada dan status kendaraan.
- Melihat dan memproses transaksi serta pengembalian.
- Mengelola inventaris dan log servis.
- Membuat laporan.
- Melihat informasi KYC dan aktivitas keamanan yang disediakan dashboard.

## Teknologi

- **Frontend:** React, TypeScript, Vite, Tailwind CSS.
- **Backend:** Node.js, Express, TypeScript (`tsx`).
- **Database:** MySQL 8.0.
- **Autentikasi:** Firebase Authentication dengan Google Sign-In.
- **AI opsional:** Google Gemini API.
- **Container:** Docker dan Docker Compose.

## Jalankan dengan Docker Compose

### Prasyarat

- Docker Desktop/Engine dengan Docker Compose.
- Git untuk mengambil repository.

### 1. Siapkan environment

Salin `.env.example` menjadi `.env`, kemudian ubah setidaknya password database:

**PowerShell:**

```powershell
Copy-Item .env.example .env
notepad .env
```

**macOS/Linux:**

```bash
cp .env.example .env
```

Ubah nilai berikut pada `.env`:

```dotenv
MYSQL_ROOT_PASSWORD=GANTI_DENGAN_PASSWORD_ROOT_KUAT
MYSQL_DATABASE=autorent
MYSQL_USER=autorent_user
MYSQL_PASSWORD=GANTI_DENGAN_PASSWORD_USER_KUAT
MYSQL_PORT=3306
APP_PORT=3000
GEMINI_API_KEY=
ADMIN_EMAILS=admin@example.com
TRUST_PROXY=0
```

- Ganti kedua password contoh dengan nilai kuat dan unik.
- `GEMINI_API_KEY` opsional; isi hanya jika ingin mengaktifkan layanan AI langsung.
- `ADMIN_EMAILS` berisi email admin yang diverifikasi, dipisahkan koma bila lebih dari satu.
- Jangan commit `.env`, API key, password, atau kredensial lain.

### 2. Periksa dan jalankan

Dari direktori repository:

```bash
docker compose config
docker compose up --pull always -d --build
docker compose ps
```

Buka:

- Aplikasi: <http://localhost:3000>
- Endpoint katalog API: <http://localhost:3000/api/vehicles>
- Adminer (akses lokal): <http://localhost:8081>

Adminer: pilih system `MySQL`, server `mysql`, lalu masukkan username, password, dan nama database dari `.env`. Jangan publikasikan Adminer ke internet.

### Perintah operasional

```bash
# Lihat status
 docker compose ps

# Lihat log aplikasi dan database
 docker compose logs --tail 100 autorent-app
 docker compose logs --tail 100 mysql

# Restart aplikasi
 docker compose restart autorent-app

# Hentikan layanan tanpa menghapus volume data
 docker compose down
```

> Hindari `docker compose down -v` pada instalasi dengan data yang ingin dipertahankan karena perintah tersebut menghapus volume Docker.

## Database dan penyimpanan

- Docker Compose menjalankan MySQL dan menyimpan datanya pada named volume `autorent_mysql_data`.
- Data aplikasi/audit memakai named volume `autorent_data` yang dipasang pada `/app/data`.
- Backend pada Compose terhubung ke MySQL melalui hostname internal `mysql:3306`.
- Port MySQL pada konfigurasi Compose terikat ke loopback host, bukan untuk akses publik.
- Skema berada pada `db/init/01-schema.sql`.

> **Peringatan skema:** `db/init/01-schema.sql` memiliki perintah `DROP TABLE IF EXISTS`. Gunakan hanya untuk inisialisasi database baru/kosong. Jangan menjalankannya manual pada database berisi data, menghapus volume untuk memperbarui skema, atau menerapkan perubahan skema sebelum membuat backup dan meninjau rencana migrasi.

## Firebase dan AI

### Firebase Authentication

Frontend membaca konfigurasi dari `firebase-applet-config.json`. Dalam salinan source yang diperiksa, nilai API key tampil sebagai `[REDACTED]`; gunakan konfigurasi Firebase milik environment Anda. Aktifkan Google Sign-In, atur authorized domains, dan verifikasi callback/login sebelum demo. Server menentukan akses admin melalui role dan email terverifikasi yang diizinkan; tinjau daftar admin bawaan di `server.ts` sebelum deployment publik.

### Gemini

Atur `GEMINI_API_KEY` pada `.env` jika akan menggunakan koneksi Gemini. Tanpa konfigurasi tersebut, beberapa fungsi dapat memakai fallback lokal. Perilaku AI dapat berubah dan jawaban harus diverifikasi.

## Development tanpa container aplikasi

Jalankan database melalui Compose, lalu jalankan server lokal:

```bash
docker compose up -d mysql
npm ci --legacy-peer-deps
npm run dev
```

Untuk menggunakan MySQL dari proses lokal, aktifkan dan sesuaikan `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, dan `DB_PASSWORD` pada `.env.example`/`.env`. Konfigurasi Compose otomatis mengatur koneksi container aplikasi ke MySQL.

Perintah proyek lain:

```bash
npm run build
npm run lint
```

## Demo presentasi

Alur demo yang disarankan:

1. Tampilkan beranda, katalog kendaraan, filter kategori, dan rentang tarif.
2. Buka detail kendaraan dan jelaskan tarif serta spesifikasi.
3. Coba rekomendasi AI dengan kebutuhan perjalanan sintetis.
4. Tunjukkan pemilihan tanggal dan jenis sewa tanpa memasukkan identitas nyata.
5. Tampilkan pilihan pembayaran sebagai simulasi, bukan transaksi sungguhan.
6. Masuk sebagai akun admin demo untuk menunjukkan tab armada, transaksi, inventaris, dan laporan.

Pastikan login Firebase dan AI sudah diuji terlebih dahulu. Gunakan akun serta data fiktif; jangan tampilkan password, API key, nomor KTP/SIM, foto identitas, atau data pribadi.

## Catatan sebelum deployment publik

Docker Compose pada repository ini cocok untuk development, presentasi, dan deployment satu host setelah konfigurasi ditinjau. Sebelum dibuka ke internet:

- Pasang HTTPS melalui reverse proxy tepercaya.
- Ganti semua kredensial contoh dan lindungi `.env`.
- Tinjau email admin bawaan serta aturan otorisasi di `server.ts`.
- Konfigurasikan Firebase untuk domain produksi dan uji login.
- Jangan mengekspos MySQL atau Adminer ke internet.
- Siapkan backup dan uji pemulihan data.
- Tinjau keamanan serta retensi data identitas dan privasi pengguna.
- Integrasikan payment gateway resmi jika akan menerima pembayaran nyata.
- Uji alur aplikasi dan keamanan pada staging menggunakan data sintetis.

## Troubleshooting singkat

- **Aplikasi tidak terbuka:** periksa `docker compose ps` dan `docker compose logs --tail 100 autorent-app`.
- **MySQL belum siap:** periksa `docker compose logs --tail 100 mysql` dan status health pada `docker compose ps`.
- **Port sudah digunakan:** ubah `APP_PORT` atau `MYSQL_PORT` pada `.env`, lalu jalankan ulang Compose.
- **Google Sign-In gagal:** periksa konfigurasi Firebase, metode Google Sign-In, authorized domains, dan konfigurasi OAuth.
- **AI tidak merespons:** periksa `GEMINI_API_KEY`, koneksi jaringan, serta log aplikasi.

## Struktur proyek

```text
.
├── db/init/                 # Skrip inisialisasi skema MySQL
├── docs/                    # Dokumentasi tambahan
├── src/
│   ├── components/          # Komponen UI React
│   ├── context/             # Context aplikasi
│   ├── lib/                 # API, autentikasi, model, dan layanan
│   └── security/            # Sanitasi dan pemeriksaan input
├── Dockerfile
├── docker-compose.yml
├── server.ts                # Express API dan server aplikasi
└── package.json
```

## Lisensi

Belum ditentukan. Tambahkan file `LICENSE` sebelum mendistribusikan repository dengan lisensi tertentu.
