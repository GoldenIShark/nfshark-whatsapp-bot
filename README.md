# NFShark WhatsApp Bot

Bot WhatsApp dan layanan AI untuk pelanggan NFShark, dibangun dengan Node.js dan [Baileys](https://github.com/WhiskeySockets/Baileys).

> **Catatan:** proyek ini tidak berafiliasi dengan WhatsApp. Penggunaan library tidak resmi tunduk pada ketentuan layanan WhatsApp. Pengguna bertanggung jawab atas penggunaannya.

## Persyaratan

| Komponen | Versi |
|---|---|
| Node.js | 22.x (wajib, lihat `.nvmrc`) |
| npm | 10.x |
| Sistem operasi | Ubuntu 22.04 atau lebih baru (diuji di Ubuntu 26.04 LTS, arsitektur aarch64) |
| Memori | Disarankan minimal 2 GB RAM, ditambah swap |
| Akun | Nomor WhatsApp untuk ditautkan, dan API key untuk layanan AI |

Daftar versi library lengkap ada di `spesifikasi-perangkat-dan-library.md` dan `daftar-library.txt`.

## Instalasi

### 1. Siapkan lingkungan

**Ubuntu biasa atau server:**

```bash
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

### 2. Pasang Node.js 22

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.bashrc
nvm install 22
nvm use 22
node -v
```

Pastikan keluarannya `v22.x`. Versi lain tidak didukung, karena dependensi `openai` mensyaratkan Node 22 atau lebih baru.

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

