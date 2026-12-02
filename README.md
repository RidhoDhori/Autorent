# AutoRent: Platform Rental Mobil Pintar & Manajemen Real-Time

## 🚀 Quick Start (Frontend + Backend + MySQL)

```bash
cp .env.example .env          # isi MYSQL_ROOT_PASSWORD dan MYSQL_PASSWORD
docker compose up -d --build  # build + jalankan semuanya
```

| Layanan | Alamat | Keterangan |
|---|---|---|
| Aplikasi (UI + API) | http://localhost:3000 | Frontend React dan backend Express dalam satu container |
| Adminer (GUI database) | http://localhost:8081 | System `MySQL`, Server `mysql`, user/password dari `.env` |
| MySQL | `127.0.0.1:3306` | Untuk DBeaver/Workbench/IDE |

Perintah berguna: `docker compose ps` · `docker compose logs -f autorent-app` · `docker compose down` (data aman) · `docker compose down -v` (**hapus semua data**).

### Cara kerja database
- Backend memakai MySQL **jika `DB_HOST` di-set** (otomatis di docker-compose). Tanpa `DB_HOST`, data disimpan di `data/store.json` seperti sebelumnya.
- Saat pertama jalan dengan database kosong, data dari `data/store.json` otomatis dimasukkan ke MySQL (seed).
- Schema ada di `db/init/01-schema.sql` (32 tabel ERD v8 + `ui_cache`). Dijalankan otomatis oleh Docker, atau oleh backend bila tabel belum ada.
- Data aplikasi dimuat ke memori saat start dan setiap perubahan ditulis ke MySQL. **Mengedit data langsung lewat Adminer saat aplikasi berjalan tidak dianjurkan** (aplikasi akan menimpanya); lihat saja, atau hentikan aplikasi dulu lalu restart setelah mengedit.
- Mengubah schema: edit `01-schema.sql`, lalu `docker compose down -v && docker compose up -d --build` (data direset dan di-seed ulang dari `data/store.json`).
- Jika MySQL tidak bisa dihubungi, backend berhenti dan dicoba ulang otomatis oleh Docker (tidak jatuh ke file supaya data lama tidak menimpa database).

### Menjalankan tanpa Docker untuk app (development)
```bash
docker compose up -d mysql      # hanya database
# di .env: aktifkan DB_HOST=127.0.0.1 dst (lihat .env.example)
npm install --legacy-peer-deps
npm run dev                     # http://localhost:3000
```

### Dipakai bersama teman satu kelompok
- **Paling mudah**: tiap orang menjalankan `docker compose up -d --build` sendiri (database lokal masing-masing, schema dan seed sama).
- **Satu server bersama**: jalankan di satu komputer, lalu teman membuka `http://IP-KOMPUTER:3000` (buka port 3000 di firewall). Untuk beda jaringan gunakan Tailscale. Port MySQL sengaja hanya terbuka ke `127.0.0.1`; jangan dibuka ke internet.
- Login Google dari IP/domain lain: tambahkan di Firebase Console → Authentication → Settings → Authorized domains.

---

Platform rental mobil modern dengan dukungan AI Recommendation, sistem pembayaran terintegrasi, dan sinkronisasi pemesanan langsung (*real-time*) ke dashboard admin.

---

## 🚀 Fitur Baru: Deployment Docker & Real-Time Sync ke Admin

Fitur ini memungkinkan aplikasi dijalankan secara terisolasi dan mudah diakses oleh orang lain (via IP Server / Localhost) tanpa memerlukan domain kustom. Seluruh data penyewaan dari pengguna akan langsung masuk ke Dashboard Admin secara *real-time* tanpa perlu me-refresh halaman.

### 🌟 Cara Kerja Sistem Real-Time:
1. **Penyewa Memesan**: Pelanggan memilih mobil, tanggal sewa, dan menyelesaikan pesanan/pembayaran di aplikasi.
2. **Push Event Server (SSE)**: Backend (`server.ts`) memancarkan event `NEW_BOOKING` dan `PAYMENT_RECEIVED` melalui *Server-Sent Events* (`/api/realtime/stream`).
3. **Admin Menerima Seketika**: Layar Admin (`AdminDashboard`) mendengarkan aliran data dan secara otomatis memperbarui tabel transaksi, notifikasi, dan status ketersediaan armada.
4. **Data Tersimpan Permanen**: Data transaksi dan armada disimpan pada persistent volume (`/app/data`) sehingga data tidak akan hilang saat container Docker di-restart.

---

## 🐳 Panduan Menjalankan dengan Docker

### 1. Prasyarat
- Docker Engine (v20+)
- Docker Compose (v2+)

### 2. Konfigurasi Lingkungan (`.env`)
Buat atau sesuaikan file `.env` di root direktori:
```env
PORT=3000
GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. Menjalankan Aplikasi (Satu Perintah)
```bash
docker compose up -d --build
```

### 4. Mengakses Aplikasi Tanpa Domain
Aplikasi dapat langsung diakses oleh siapa saja di jaringan yang sama:
- **Di komputer lokal**: `http://localhost:3000`
- **Diakses oleh orang lain via LAN / IP Server**: `http://<IP_SERVER_ATAU_KOMPUTER_ANDA>:3000`
  *(Contoh: `http://192.168.1.50:3000` atau `http://103.xxx.xxx.xxx:3000`)*

### 5. Menghentikan Container
```bash
docker compose down
```

---

## 🗄️ Skema Database (ERD v8)

Penyimpanan `data/store.json` kini berformat tabel ternormalisasi sesuai `autorent-erd-v8.mermaid`
(`schema: "autorent-erd-v8"`, kunci `tables`): `user`, `admin`, `customer`, `kyc_verification`,
`id_document_scan`, `face_scan`, `vehicle` + subtipe (`passenger_vehicle`, `commercial_vehicle`, `sedan`, `suv`,
`pickup_truck`, `medium_bus`), `service_log`, `rental_transaction` + subtipe (`daily_rental`, `weekly_rental`,
`monthly_rental`), `payment`, `payment_receipt`, `history_record`, `report` (+ `daily_revenue_report`,
`monthly_utilization_report`, `report_transaction`), `notification`, `ai_*`, dan `security_audit`.

- Rencana sewa: **Daily, Weekly, Monthly** (tidak ada lagi CorporateLease / pelanggan korporat).
- KYC (KTP/SIM + wajah) hanya untuk `customer`; admin terdaftar di tabel `admin` (whitelist akun Google).
- Kolom sensitif (`customer.contact`, `id_document_scan.documentNumber`) terenkripsi AES-256-GCM.
- `uiCache` memuat data tampilan yang tidak ada di ERD (galeri foto, telemetri, metadata notifikasi).
- File `store.json` lama (format datar) otomatis dimigrasikan saat server pertama kali dijalankan.
- Pemetaan tabel <-> JSON API ada di `src/db/erd.ts`; bentuk respons API tidak berubah.

## 🛡️ Fitur Baru: Verifikasi Identitas & Biometrik Wajah Anti-Fraud (e-KYC)

Fitur ini diimplementasikan untuk mencegah penggunaan data fiktif atau pencurian identitas orang lain saat menyewa mobil. Penyewa tidak dapat lagi sekadar mengetik sembarang nomor identitas, melainkan **wajib memindai dokumen resmi (KTP atau SIM)** dan **memindai wajah langsung (selfie biometrik liveness)**.

### 🌟 Alur & Cara Kerja:
1. **Pemindaian Dokumen Resmi (e-KTP / SIM)**:
   - Pemindaian visual melalui kamera perangkat dengan bingkai panduan kartu & deteksi OCR.
   - Opsi unggah foto kartu atau pengujian cepat dengan sampel e-KYC demo.
   - Pengecekan otomatis format 16-digit NIK (KTP) atau nomor SIM, nama lengkap, dan alamat.
2. **Pemindaian Wajah & Liveness (Anti-Spoofing)**:
   - Kamera depan dengan oval reticle menginstruksikan penyewa menghadapkan wajah dan deteksi liveness aktif.
   - Algoritma pencocokan biometrik membandingkan wajah di selfie dengan foto pada dokumen KTP/SIM.
   - Menghasilkan skor kecocokan biometrik (contoh: 98.4% Match).
3. **Data Terkunci & Valid**:
   - Data nama, nomor identitas, dan alamat terisi otomatis dari hasil scan OCR dan terkunci agar tidak dapat dipalsukan.
   - Tombol pembayaran hanya akan terbuka jika verifikasi biometrik berhasil.
4. **Inspeksi Admin Dashboard**:
   - Pada tabel Transaksi di Admin Dashboard, terdapat kolom **e-KYC Biometrik**.
   - Admin dapat mengklik tombol badge untuk menginspeksi foto KTP/SIM asli, foto selfie biometrik penyewa, skor kecocokan, dan data hasil ekstraksi secara mendalam sebelum menyetujui serah terima kendaraan.

---

## 📁 Struktur Data Volume Docker
- Volume path di container: `/app/data`
- Nama volume di Docker: `autorent_data`
- File penyimpanan: `store.json` (berisi armada, riwayat penyewaan lengkap, notifikasi, dan data profil pengguna terverifikasi e-KYC).

## 🐳 Menjalankan dengan Docker

```bash
cp .env.example .env        # isi GEMINI_API_KEY (opsional)
docker compose up -d --build
```

Aplikasi tersedia di `http://<IP-server>:3000`. Data tersimpan di volume `autorent_data` (`/app/data`).
Agar login Google berfungsi dari domain/IP lain, tambahkan domain tersebut di Firebase Console →
Authentication → Settings → Authorized domains.
