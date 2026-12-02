# Keamanan AutoRent

Ringkasan kontrol keamanan yang diterapkan (kode: `src/security/hardening.ts`, `src/security/rfc4949.ts`, `server.ts`).

## 1. Identitas & akses (mencegah pencurian data / eskalasi hak akses)
- Pemanggil dikenali dari **Firebase ID token** yang diverifikasi di server (tanda tangan RS256 Google, `aud`, `iss`, `exp`, `iat`). Header `x-user-id`, `x-client-role` dan `x-admin-key` **tidak lagi dipercaya**.
- Admin = akun Google ber-email terverifikasi yang ada di `ADMIN_EMAILS` (plus akun admin bawaan). Aturan lama "email berawalan `admin@`" dihapus.
- `PUT /api/users/:id` hanya untuk pemilik akun (atau admin), memakai daftar field yang diizinkan; `role`, `email`, `id` tidak pernah diambil dari body.
- Daftar pengguna, log servis, audit keamanan, pengembalian kendaraan: **khusus admin**. Transaksi & notifikasi dibatasi per pemilik.
- Stream realtime (SSE) hanya mengirim id, tanpa data pribadi/foto KTP.
- `/data`, `/.env`, `server.ts`, `src/security`, `src/db`, `docker-compose.yml` tidak pernah disajikan (404).

## 2. Validasi input (mencegah injeksi & eksekusi kode jarak jauh)
- Whitelist field (mass-assignment), normalisasi Unicode (NFKC), pembuangan karakter tak terlihat, batas panjang, validasi angka/tanggal/enum.
- Harga sewa **dihitung ulang di server** (harga dari klien diabaikan); durasi, paket minimal, status awal selalu `pending`.
- KYC wajib untuk penyewa dan tidak lagi dibuat otomatis oleh server.
- Tidak ada `eval`/eksekusi dinamis; deteksi SQL/NoSQL/OS-command/path-traversal/prototype-pollution di middleware RFC 4949; batas body 12 MB; rate limit per IP dan per akun (AI 20/menit, KYC 15/menit, pembayaran 20/menit).

## 3. Malware / unggahan
- Gambar hanya boleh `https://` (bukan localhost/IP privat), path lokal, atau data-URL PNG/JPEG/WebP/GIF yang **byte-nya benar-benar gambar** (magic bytes) dan ≤ 10 MB. SVG, HTML, `javascript:`, dan file berekstensi gambar palsu ditolak.
- Ekspor CSV kebal *formula injection*.

## 4. Keamanan AI
- **Kebocoran prompt:** kode kanari rahasia di instruksi sistem; semua jawaban dipindai; jika memuat kanari/potongan instruksi/kunci API, jawaban diganti pesan aman. Deteksi serangan input (jailbreak, "tampilkan prompt", role spoofing, obfuscation) sebelum sampai ke model. Riwayat chat dari klien dipaksa hanya `user/model` (peran `system` palsu diturunkan).
- **Injeksi keluaran:** output model dianggap data tak tepercaya: HTML/script/handler dibuang, gambar markdown (beacon) dan tautan dihapus, nomor/email asing disamarkan, panjang dibatasi; saran kendaraan hanya dari armada yang tersedia.
- **Misinformasi:** model hanya diberi data armada; dilarang menjanjikan promo/tindakan; tautan dan kontak yang tidak resmi dihapus.
- **Human in the loop:** AI hanya memberi saran dan tidak dapat membuat/mengubah pesanan. Permintaan refund, komplain, kecelakaan, klaim, atau perubahan data dialihkan ke admin (notifikasi "Perlu Ditinjau"). Konfirmasi/penolakan pesanan, refund, penghapusan armada tetap oleh admin.

## 5. Praktik umum
- Header: CSP (produksi), HSTS (produksi), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store` untuk API, tanpa `X-Powered-By`.
- Error server tidak membocorkan stack trace; kolom sensitif (kontak, nomor KTP) terenkripsi AES-256-GCM; jejak audit keamanan dicatat.
- Docker: `no-new-privileges` dan `cap_drop: ALL`.

## Batasan yang perlu diketahui
- Pembayaran adalah **simulasi** (tidak ada payment gateway sungguhan); integrasikan gateway nyata dengan verifikasi webhook sebelum dipakai untuk uang asli.
- Verifikasi wajah/KTP adalah simulasi; gunakan penyedia eKYC berlisensi untuk produksi.
- Rate limit disimpan di memori (satu instance). Untuk beberapa instance gunakan Redis.
- Pakai HTTPS (reverse proxy) di produksi dan daftarkan domain di Firebase Authorized domains.
- `INSECURE_DEV_AUTH=1` hanya untuk pengujian otomatis.
