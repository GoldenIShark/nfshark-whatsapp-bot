# NFShark WhatsApp Bot

Bot WhatsApp dan layanan AI untuk pelanggan NFShark, dibangun dengan Node.js dan [Baileys](https://github.com/WhiskeySockets/Baileys).

> **Catatan:** proyek ini tidak berafiliasi dengan WhatsApp. Penggunaan library tidak resmi tunduk pada ketentuan layanan WhatsApp. Pengguna bertanggung jawab atas penggunaannya.

## Persyaratan

| Komponen | Versi |
|---|---|
| Node.js | 22.5.0 hingga sebelum 22.6.0 (wajib; lihat `.nvmrc` untuk memilih Node.js 22) |
| npm | 10.x |
| Sistem operasi | Ubuntu 22.04 atau lebih baru (diuji di Ubuntu 26.04 LTS, arsitektur aarch64) |
| Memori | Disarankan minimal 2 GB RAM, ditambah swap |
| Akun | Nomor WhatsApp untuk ditautkan, dan API key untuk layanan AI |

Versi minimum Node.js ditetapkan di `package.json` melalui `engines.node: "~22.5.0"`. npm akan menampilkan peringatan `EBADENGINE` jika versi Node.js tidak memenuhi persyaratan tersebut. Daftar versi library lengkap ada di `spesifikasi-perangkat-dan-library.md` dan `daftar-library.txt`.

## Instalasi

### 1. Siapkan lingkungan

**Ubuntu biasa atau server:**

```text
sudo apt update
sudo apt install -y git curl unzip
```

**Di dalam Termux (proot-distro Ubuntu):**

Jalankan di Termux, lalu masuk ke Ubuntu:

```bash
pkg install proot-distro
proot-distro install ubuntu
proot-distro login ubuntu
```

Setelah masuk ke Ubuntu, jalankan perintah `apt` di atas.

### 2. Pasang Node.js 22 LTS

Pasang dan aktifkan Node.js 22 LTS menggunakan nvm:

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.bashrc
nvm install 22
nvm use 22
node -v
npm -v
```

Pastikan `node -v` menampilkan versi `v22.5.x`. Rentang `~22.5.0` menerima patch release pada seri 22.5, tetapi tidak menerima 22.6 atau versi minor berikutnya. File `.nvmrc` berisi `22`; aktifkan Node.js 22 dengan `nvm use 22`.

**Penting untuk server yang sebelumnya memakai Node.js 20:** jalankan `nvm install 22` dan `nvm use 22` pada akun pengguna yang menjalankan bot, lalu pastikan service/process manager (misalnya systemd atau PM2) memakai executable Node.js dari instalasi nvm tersebut. Setelah itu jalankan `node -v` dan `npm ci`, kemudian restart bot. Mengubah `engines` saja tidak mengganti runtime Node.js yang sudah dipakai server.

### 3. Unduh proyek

```bash
git clone https://github.com/GoldenIShark/nfshark-whatsapp-bot.git
cd nfshark-whatsapp-bot
```

### 4. Pasang dependensi

Gunakan `npm ci` agar versi yang terpasang sama persis dengan `package-lock.json`:

```bash
npm ci
npm ls --depth=0
```

Jika `npm ci` gagal karena lockfile tidak sinkron, kirim pesan errornya sebelum mengubah `package-lock.json`.

### 5. Buat file `.env`

Buat file baru, lalu isi nilainya:

```bash
nano .env
```

Isi minimal:

```
OPENAI_API_KEY=isi_api_key_anda
OPENAI_BASE_URL=https://api.freeaiapikey.com/v1
OPENAI_MODEL=openai/gpt-5.6-sol
```

Batasi izin file agar hanya pemilik yang bisa membacanya:

```bash
chmod 600 .env
```

Jangan pernah meng-commit `.env` ke repositori. File ini sudah masuk `.gitignore`.

### 6. Jalankan bot

```bash
npm start
```

Pilih metode login:

- **1 (QR code):** scan QR di terminal menggunakan perangkat lain.
- **2 (kode pairing):** masukkan nomor WhatsApp dengan kode negara tanpa `+`, contoh `628123456789`. Bot akan menampilkan kode 8 digit. Di HP, buka **WhatsApp > Perangkat tertaut > Tautkan perangkat > Tautkan dengan nomor telepon**, lalu masukkan kode tersebut.

Setelah terhubung, terminal menampilkan `Bot tersambung!`. Sesi disimpan di folder `auth_info/`, jadi tidak perlu login ulang kecuali folder itu dihapus.

## Memori pelanggan

Bot menyimpan teks percakapan pelanggan secara lokal menggunakan SQLite:

- Riwayat pesan disimpan selama 30 hari.
- Profil pelanggan (nama profil WhatsApp yang diberikan pelanggan dan waktu chat terakhir) disimpan selama 60 hari sejak chat terakhir.
- Konteks AI mengambil 10–24 pesan dari hari ini. Jika pesan hari ini kurang dari 10, bot mengambil 10 pesan terakhir lintas hari.
- Pembersihan otomatis berjalan saat bot mulai dan selanjutnya setiap 24 jam.
- Teks yang terdeteksi berisi kredensial, kode OTP/PIN, atau nomor kartu/rekening tidak dimasukkan ke riwayat.
- Database default berada di `data/customer-memory.sqlite`; folder database tidak masuk Git.

Opsional, atur lokasi database dan zona waktu melalui environment:

```dotenv
CUSTOMER_MEMORY_DB_PATH=/lokasi/penyimpanan-persisten/customer-memory.sqlite
CUSTOMER_MEMORY_TIME_ZONE=Asia/Jakarta
```

**Penting untuk hosting:** gunakan disk/volume persisten yang dipasang ke lokasi database. Penyimpanan filesystem sementara dapat menghilangkan database saat instance diganti atau dideploy ulang. Pilihan hosting dan volume persisten perlu dipastikan sebelum bot dipindahkan ke layanan hosting.

## Menguji bot

Dari HP lain, kirim pesan ke nomor bot dengan awalan `@bot`:

```
@bot apa saja paket NFShark?
```

Jika pesan tidak dijawab, cek log di `log/sistem/` dan pastikan `OPENAI_MODEL` dan `OPENAI_BASE_URL` sudah benar.

## Pemeriksaan sintaks

```bash
npm run check
```

Perintah ini memeriksa sintaks semua file utama tanpa menjalankan bot.

## Pemecahan masalah

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| `Connection Failure` dengan `statusCode 405` | Versi Baileys terlalu lama atau pre-release | Pakai versi stabil yang dikunci di `package.json` |
| `Connection Closed` saat pairing | Sesi rusak atau kode sudah kedaluwarsa | Hentikan bot, jalankan `rm -rf auth_info`, lalu ulangi |
| Pesan dijawab fallback | API key salah, model tidak tersedia, atau parameter tidak didukung | Cek `.env`, lalu cek daftar model dengan `curl "$OPENAI_BASE_URL/models"` |
| `Cannot find module` | Dependensi belum terpasang | Jalankan `npm ci` |
| `npm ci` gagal | `package-lock.json` tidak sinkron | Jangan ubah sembarangan, kirim pesan error untuk diperiksa |

## Catatan lingkungan

- Jangan menyalin folder `node_modules` antar perangkat atau antar sistem operasi, karena modul native hanya cocok di lingkungan tempat ia dibangun. Selalu jalankan `npm ci` di perangkat tujuan.
- Di Termux, folder penyimpanan bersama (`/storage/emulated/0`) tidak mendukung permission dan symlink dengan baik. Kerjakan proyek di dalam Ubuntu, lalu gunakan penyimpanan bersama hanya sebagai cadangan file sumber.
- Bot berhenti jika aplikasi Termux ditutup atau sistem Android mematikannya. Pertimbangkan menonaktifkan optimasi baterai untuk Termux.
- Pantau sisa disk dengan `df -h ~`, karena cache npm dan folder `log/` bisa bertambah.

## Lisensi

Proyek ini berlisensi MIT. Lihat berkas [LICENSE](LICENSE).
