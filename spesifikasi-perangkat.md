# Spesifikasi Perangkat dan Library: Bot WhatsApp & Website NFShark

Dokumen ini merangkum lingkungan dan dependensi yang sudah diuji pada proyek rebuild. Semua nilai berasal dari output perintah di perangkat, bukan dari perkiraan.

## 1. Status Dokumen

- **Disiapkan oleh:** Project Director (Claude), berdasarkan hasil uji Project Owner.
- **Tanggal:** 2 Desember 2026.
- **Status:** Berjalan dan tersambung. Login kode pairing berhasil, koneksi stabil, dan jawaban AI normal.

## 2. Perangkat dan Lingkungan

| Item | Nilai | Catatan |
|---|---|---|
| Sistem operasi | Ubuntu 26.04.1 LTS (Resolute Raccoon) | Berjalan di dalam proot-distro pada Termux |
| Kernel | Linux 6.17.0-PRoot-Distro | Kernel berasal dari host Android |
| Arsitektur | aarch64 (ARM64) | Perlu diperhatikan untuk modul native |
| RAM | 2.7 GiB total, sekitar 1.9 GiB terpakai | Pantau setelah berjalan lama |
| Swap | 4.5 GiB, sekitar 1.4 GiB terpakai | |
| Disk root | 48 GB, terpakai 44 GB (93%), sisa 3.6 GB | Perlu dibersihkan secara berkala |
| Node.js | v22.23.5 | Wajib 22.x, sesuai `.nvmrc` |
| npm | 10.9.9 | |

**Batasan lingkungan**

- Bot berhenti jika aplikasi Termux ditutup atau dimatikan oleh sistem Android.
- Sisa disk dan RAM terbatas, sehingga cache npm dan folder `log/` harus dipantau.

## 3. Library

| Library | Versi | Syarat Node | Fungsi | Status |
|---|---|---|---|---|
| `@whiskeysockets/baileys` | 7.0.0 | >= 20.0.0 | Koneksi WhatsApp, login QR dan kode pairing | Stabil. Menggantikan 7.0.0-rc14 yang menghasilkan error 405 |
| `baileys-buttons` | 1.3.2 | - | Tombol dan daftar interaktif | Peer dependency Baileys `>=6.7.0 \|\| >=7.0.0-rc`, kompatibel |
| `openai` | 7.65.0 | >= 22.0.0 | Pemanggilan AI API (OpenAI-compatible) | Syarat Node 22 menentukan versi Node |
| `pino` | 10.4.0 | - | Logger (level silent) | Dipertahankan |
| `dotenv` | 18.0.10 | >= 12 | Membaca file `.env` | Dipertahankan |
| `qrcode-terminal` | 0.12.0 | - | Menampilkan QR di terminal | Dipertahankan |

Total paket terpasang sekitar 80, termasuk dependensi turunan. Daftar lengkap bisa dilihat dari file daftar library `daftar-library.txt`. Dua paket berstatus `extraneous` (`@emnapi/runtime` dan `@img/sharp-wasm32`) tidak dibutuhkan dan dibersihkan dengan `npm prune`.

## 4. Konfigurasi Layanan AI

| Variabel | Nilai | Catatan |
|---|---|---|
| `OPENAI_BASE_URL` | `https://api.freeaiapikey.com/v1` | Terverifikasi lewat endpoint `/models` |
| `OPENAI_MODEL` | `openai/gpt-5.6-sol` | Model lama `openai/gpt-6.2-sol` tidak tersedia |
| `OPENAI_API_KEY` | Disimpan di `.env` | Jangan ditampilkan atau dikirim ke chat |

**Parameter permintaan AI**

- `temperature` **tidak dikirim**, karena model ini menolak parameter tersebut dengan status 400.
- `max_tokens: 512` dan `timeout` tetap dipakai.

## 5. Login WhatsApp

- Metode yang digunakan: **kode pairing 8 digit**. Metode QR tetap tersedia, tetapi tidak praktis untuk satu perangkat.
- Sesi disimpan di folder `auth_info/`.
- Reconnect otomatis dengan jeda 3 detik. Socket lama ditutup sebelum yang baru dibuat.
- Jika statusCode `loggedOut`, bot berhenti dan meminta `auth_info` dihapus.

## 6. Keputusan yang Sudah Disetujui

- Node.js 22 sebagai versi wajib.
- Baileys 7.0.0 (stabil), dikunci persis tanpa `^`.
- Login kode pairing dan sistem AI API key dipertahankan.
- Model AI `openai/gpt-5.6-sol`, tanpa parameter `temperature`.
- File yang dipertahankan: `connection.js` (diperbaiki reconnect-nya), `aiService.js`, `aiSessionStore.js`, `aiHandler.js`, `logger.js`, `aiConfig.js`, `systemLog.js`, dan `packageService.js`.

## 7. Yang Belum Diverifikasi

- `messageHandler.js` belum diuji penuh, termasuk routing `isBotPrefix` dan `isWebsiteTopic`.
- Fitur paket dan menu (`menuService.js`, `conversationSession.js`) belum diuji.
- Stabilitas memori dan disk setelah berjalan berjam-jam.
- Izin dan kepemilikan file `.env` belum diperiksa lebih lanjut. Izin sudah diset ke 600.

## 8. Langkah Lanjut

1. Bersihkan paket yang tidak dibutuhkan dengan `npm prune`.
2. Hapus baris debug jika masih ada, lalu jalankan `npm run check`.
3. Uji routing AI dan fitur paket dari HP lain.
4. Pantau RAM dan disk setelah 6 jam berjalan.
5. Simpan `package.json`, `package-lock.json`, dan `.nvmrc` sebagai acuan versi.
