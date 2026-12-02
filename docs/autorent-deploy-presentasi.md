# AutoRent — Dokumentasi Deploy dan Presentasi

## 1. Ringkasan proyek

AutoRent adalah aplikasi web penyewaan kendaraan yang menghubungkan pelanggan dengan katalog armada dan menyediakan dashboard operasional untuk admin. Aplikasi memiliki alur pencarian kendaraan, pemesanan, pembayaran simulasi, pengelolaan armada dan transaksi, pencatatan servis, laporan, serta fitur asisten AI.

Dokumen ini dibuat dari struktur proyek dan konfigurasi yang ada. Beberapa fitur eksternal, khususnya login Firebase dan AI Gemini, perlu diuji dengan konfigurasi kredensial yang benar sebelum dipresentasikan atau dibuka ke internet.

## 2. Teknologi dan arsitektur

- **Frontend:** React, TypeScript, Vite, Tailwind CSS.
- **Backend:** Node.js dengan Express; server menyajikan API dan hasil build React.
- **Database:** MySQL 8.0, memakai skema relasional pada `db/init/01-schema.sql`.
- **Login:** Firebase Authentication dengan Google Sign-In.
- **AI:** Integrasi Gemini opsional; server memiliki jalur fallback untuk beberapa fungsi AI jika layanan model tidak tersedia.
- **Kontainer:** Docker Compose menjalankan aplikasi, MySQL, dan Adminer.
- **Data tambahan:** Volume `autorent_data` menyimpan data aplikasi/audit; volume `autorent_mysql_data` menyimpan data MySQL.

Alur ringkas:

```text
Browser
  ├── AutoRent React UI ── HTTP ── Express API (port 3000)
  └── Firebase Authentication (Google Sign-In)
                                  │
                                  └── MySQL (jaringan internal Compose, port 3306)

Adminer (opsional, host lokal port 8081) ── MySQL
```

Di dalam jaringan Docker, backend menghubungi MySQL melalui hostname service `mysql`, bukan `localhost`.

## 3. Fitur aplikasi

### Pelanggan

- Melihat katalog kendaraan yang tersedia.
- Menyaring armada berdasarkan kategori dan rentang tarif.
- Melihat detail kendaraan, fasilitas, serta tarif.
- Masuk menggunakan akun Google melalui Firebase.
- Membuat pemesanan Daily, Weekly, atau Monthly dengan tanggal sewa.
- Mengisi data kontak dan menjalani alur verifikasi identitas KTP/SIM serta wajah.
- Memilih metode pembayaran yang disimulasikan, seperti QRIS dan Virtual Account.
- Melihat pemesanan, notifikasi, riwayat, dan profil.
- Meminta rekomendasi armada dan bertanya kepada AutoRent AI.

### Admin

- Mengelola data armada dan status kendaraan.
- Melihat serta memproses transaksi, termasuk konfirmasi dan pengembalian.
- Mengelola inventaris dan catatan servis.
- Membuat laporan harian/bulanan.
- Melihat informasi verifikasi identitas dan aktivitas keamanan yang tersedia pada dashboard.

Akses admin ditentukan server melalui role akun dan email terverifikasi yang diizinkan. Konfigurasikan `ADMIN_EMAILS` untuk email admin yang akan dipakai. Tinjau juga email admin bawaan yang ditentukan dalam `server.ts`; hapus atau ganti sesuai kebijakan sebelum deployment publik.

### Batasan demo yang perlu disampaikan

- Tombol pembayaran pada aplikasi merupakan **simulasi**, bukan bukti integrasi pembayaran bank/payment gateway sungguhan.
- Form Support saat ini hanya menampilkan status sukses di browser dan belum mengirim pesan ke API/backend.
- Hasil AI bersifat bantuan/rekomendasi dan harus diverifikasi; ketersediaan fitur AI langsung bergantung pada API key dan layanan eksternal.
- KYC yang terlihat pada aplikasi bukan pengganti verifikasi legal/operasional penyedia identitas kecuali integrasi tersebut benar-benar diaktifkan.

## 4. Struktur data

Skema database mendefinisikan tabel untuk:

- Akun `user`, peran `admin`, dan profil `customer`.
- Kendaraan `vehicle` serta kapasitas/detail terkait pada `passenger_vehicle`.
- Servis armada pada `service_log`.
- Transaksi rental pada `rental_transaction` dengan detail tipe sewa harian/mingguan/bulanan.
- Pembayaran dan bukti pembayaran.
- Verifikasi KYC, pemindaian dokumen, dan pemindaian wajah.
- Laporan, notifikasi, rekomendasi/chat AI, dan audit keamanan.

Skema menyatakan foreign key untuk relasi utama dan UNIQUE untuk plat kendaraan. Nilai transaksi, identitas, dan log merupakan data sensitif: gunakan data demo sintetis saat presentasi.

> **Peringatan database:** `db/init/01-schema.sql` berisi `DROP TABLE IF EXISTS`. Docker MySQL menjalankan skrip init saat inisialisasi direktori data yang masih kosong. Jangan menghapus volume MySQL untuk “memperbaiki” deploy dan jangan menjalankan skrip tersebut manual pada database berisi data. Backup database dan tinjau migrasi terlebih dahulu sebelum perubahan skema.

## 5. Persiapan sebelum deploy

Kebutuhan:

- Docker Desktop berjalan dengan dukungan Docker Compose.
- Folder proyek berisi `Dockerfile`, `docker-compose.yml`, `.env.example`, `package-lock.json`, dan folder `db/init`.
- Akses jaringan untuk mengunduh image dan dependency saat build.
- Untuk login Google: Firebase project dan domain aplikasi yang sudah diizinkan pada Firebase Authentication.
- Untuk fitur AI langsung: API key Gemini valid jika fitur tersebut akan didemokan.

### Konfigurasi environment

Dari PowerShell pada folder proyek:

```powershell
Copy-Item .env.example .env
notepad .env
```

Isi nilai berikut dengan password unik yang tidak dipakai di tempat lain:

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

- `MYSQL_ROOT_PASSWORD` dan `MYSQL_PASSWORD` wajib diubah dari nilai contoh.
- `GEMINI_API_KEY` opsional untuk integrasi AI langsung. Jangan memasukkan key nyata dalam slide, source code publik, screenshot, atau repositori.
- `ADMIN_EMAILS` berisi satu atau lebih email, dipisahkan koma. Gunakan email akun Google yang sudah diverifikasi dan pastikan konfigurasi di `server.ts` telah ditinjau.
- `TRUST_PROXY` tetap `0` kecuali aplikasi ditempatkan di belakang reverse proxy tepercaya dan pengaturan proxy sudah dipahami.
- `firebase-applet-config.json` saat pemeriksaan berisi nilai API key `[REDACTED]`. Ganti melalui konfigurasi Firebase proyek yang benar sebelum menguji Google Sign-In. Atur authorized domains dan OAuth consent/settings pada Firebase/Google Cloud.
- `.env` berisi rahasia dan **tidak boleh di-commit**. API key Firebase sisi browser bukan pengganti aturan keamanan; batasi domain dan siapkan kebijakan Firebase yang sesuai.

## 6. Deploy lokal dengan Docker Compose

Jalankan dari folder yang berisi `docker-compose.yml`:

```powershell
docker compose config
docker compose up --pull always -d --build
docker compose ps
```

Perintah pertama memeriksa konfigurasi hasil interpolasi environment. Perintah kedua menarik image yang diperlukan, membangun image aplikasi, lalu menjalankan layanan di background. Perintah ketiga menampilkan status layanan.

Akses:

- Aplikasi: `http://localhost:3000`
- Adminer: `http://localhost:8081` (hanya terikat ke komputer lokal)
- MySQL: `localhost:3306` dari host; di dalam Compose backend memakai `mysql:3306`.

Login Adminer untuk lingkungan lokal:

- System: MySQL
- Server: `mysql`
- Username: nilai `MYSQL_USER` di `.env` (atau `root` jika memang diperlukan)
- Password: nilai password yang sesuai di `.env`
- Database: nilai `MYSQL_DATABASE`

Jangan mempublikasikan Adminer ke internet. Compose saat ini membatasi port Adminer dan MySQL ke loopback host, sedangkan port aplikasi dipublikasikan pada antarmuka host.

### Perintah pemeriksaan dan troubleshooting

```powershell
docker compose ps
docker compose logs --tail 100 autorent-app
docker compose logs --tail 100 mysql
Invoke-WebRequest http://localhost:3000/ -UseBasicParsing
docker compose exec mysql mysqladmin ping -h localhost -u root -p
```

Masukkan password MySQL saat diminta. Jangan menaruh password di screenshot atau merekamnya saat presentasi.

Untuk restart aplikasi tanpa menghapus data:

```powershell
docker compose restart autorent-app
```

Untuk menghentikan layanan tanpa menghapus volume database:

```powershell
docker compose down
```

**Jangan gunakan `docker compose down -v` pada instalasi yang datanya perlu dipertahankan.** Opsi `-v` menghapus volume yang menyimpan data.

## 7. Checklist konfigurasi untuk deploy publik

Deployment Compose ini cocok sebagai demonstrasi atau layanan satu host. Sebelum penggunaan publik:

1. Pasang reverse proxy HTTPS di depan aplikasi; jangan mengandalkan HTTP biasa untuk login atau data pribadi.
2. Batasi port aplikasi sesuai jaringan dan kebijakan server. MySQL dan Adminer tidak boleh terbuka untuk umum.
3. Ganti seluruh password contoh, amankan `.env`, dan jangan menyimpan rahasia di image atau repositori.
4. Tinjau email admin bawaan pada `server.ts`, daftar `ADMIN_EMAILS`, verifikasi identitas, dan semua hak akses admin.
5. Ganti konfigurasi Firebase placeholder, whitelist domain produksi, dan verifikasi alur Google Sign-In pada domain sebenarnya.
6. Buat backup database dan rencana pemulihan; uji pemulihan pada lingkungan terpisah.
7. Tinjau `db/init/01-schema.sql` sebelum memakai database yang sudah berisi data karena skrip init menghapus tabel saat dijalankan.
8. Pastikan kebijakan privasi, retensi foto identitas, persetujuan pengguna, dan akses staf sesuai kebutuhan serta peraturan yang berlaku.
9. Verifikasi API key/kuota Gemini dan siapkan cara demo tanpa AI langsung bila layanan eksternal tidak tersedia.
10. Lakukan pengujian fungsional dan keamanan pada staging menggunakan akun serta data sintetis sebelum produksi.

Untuk deployment multi-host/multi-node, Compose bukan orkestrasi cluster. Gunakan solusi orkestrasi yang sesuai dan siapkan konfigurasi secrets, networking, persistence, backup, monitoring, serta TLS secara eksplisit.

## 8. Checklist verifikasi sebelum presentasi

- [ ] `docker compose ps` menunjukkan aplikasi berjalan dan MySQL `healthy`.
- [ ] Halaman `http://localhost:3000` terbuka.
- [ ] Endpoint katalog `http://localhost:3000/api/vehicles` merespons JSON.
- [ ] Katalog memuat kendaraan dan filter kategori/tarif dapat dipakai.
- [ ] Login Google berhasil dengan konfigurasi Firebase yang benar, atau login tidak dijadikan bagian demo.
- [ ] Akun admin yang dipakai sudah diverifikasi dan dapat membuka dashboard.
- [ ] AI diuji dengan API key aktif, atau siapkan penjelasan bahwa hasil AI dapat menggunakan fallback.
- [ ] Alur booking dan pembayaran hanya diperagakan sebagai simulasi; gunakan data fiktif.
- [ ] Tidak ada token, password, nomor identitas, foto KTP, atau data pelanggan nyata terlihat di layar.
- [ ] Browser sudah membuka tab yang diperlukan dan notifikasi pribadi ditutup.

Pada pemeriksaan proyek saat dokumentasi disiapkan, `http://localhost:3000/` dan `/api/vehicles` mengembalikan HTTP 200, container aplikasi/MySQL/Adminer tampak berjalan, dan healthcheck MySQL berstatus healthy. Status tersebut adalah pemeriksaan saat itu, bukan jaminan layanan akan selalu aktif.

## 9. Alur demo langsung (sekitar 5–7 menit)

1. **Pembukaan:** jelaskan masalah yang diselesaikan AutoRent dan peran pelanggan/admin.
2. **Beranda:** tunjukkan navigasi, hero, katalog, kategori, dan filter tarif.
3. **Detail kendaraan:** pilih satu kendaraan demo dan jelaskan tarif serta spesifikasi.
4. **Rekomendasi AI:** masukkan kebutuhan perjalanan sederhana, misalnya jumlah penumpang dan batas anggaran. Tunjukkan bahwa rekomendasi membantu pencarian, bukan menggantikan keputusan pengguna.
5. **Pemesanan:** tunjukkan pemilihan tanggal dan paket Daily/Weekly/Monthly. Gunakan akun demo dan identitas fiktif; jangan menuntaskan transaksi sungguhan.
6. **Pembayaran:** tampilkan QRIS/Virtual Account sebagai simulasi alur antarmuka dan sebutkan bahwa gateway nyata belum diklaim.
7. **Dashboard admin:** tampilkan tab armada, transaksi, inventaris, dan laporan. Jelaskan kontrol status kendaraan dan pemantauan servis.
8. **Penutup:** rangkum arsitektur React–Express–MySQL, login Google/Firebase, serta langkah yang diperlukan sebelum produksi.

### Naskah pembuka singkat

“AutoRent adalah aplikasi web untuk mengelola proses penyewaan mobil dari sisi pelanggan dan admin. Pelanggan dapat menelusuri armada, mendapatkan rekomendasi, dan mengisi pemesanan. Admin dapat mengelola kendaraan, transaksi, servis, dan laporan. Aplikasi dibangun dengan React dan Express, menggunakan MySQL untuk penyimpanan, serta Firebase untuk autentikasi Google.”

### Naskah penutup singkat

“Demo ini menunjukkan alur utama AutoRent dan struktur pengelolaan operasionalnya. Beberapa integrasi seperti pembayaran dan verifikasi identitas perlu dianggap simulasi sampai terhubung ke penyedia resmi dan diuji pada lingkungan produksi.”

## 10. Catatan teknis untuk sesi tanya jawab

- **Bagaimana backend terhubung ke database?** Docker Compose memberi backend hostname internal `mysql`; MySQL tidak perlu diekspos ke internet.
- **Bagaimana membedakan admin dan pelanggan?** Server memeriksa identitas Google yang terverifikasi dan daftar/role admin. Jangan mengandalkan perubahan UI saja sebagai kontrol akses.
- **Bagaimana data bertahan saat container dibuat ulang?** Data MySQL dan data aplikasi berada pada named volume. Menghapus volume dapat menghapus data.
- **Apa respons saat Gemini tidak tersedia?** Sebagian fungsi memiliki jalur fallback; perilaku dan kualitas jawaban tetap perlu diuji dengan konfigurasi demo.
- **Apakah pembayaran sudah nyata?** UI saat ini menyediakan simulasi; integrasi gateway dan rekonsiliasi pembayaran harus ditambahkan sebelum menerima pembayaran nyata.
- **Apakah aplikasi sudah siap produksi?** Dokumen ini tidak menyatakan demikian. HTTPS, secrets, Firebase domain, admin allowlist, backup, privasi, monitoring, dan uji keamanan harus diselesaikan lebih dahulu.
