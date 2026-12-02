# Services

- `aiService.js` mengirim permintaan ke API OpenAI-compatible, menerapkan aturan jawaban NFShark, membatasi riwayat, timeout, dan fallback.
- `aiSessionStore.js` menyimpan riwayat terpisah per pelanggan, mengantre operasi pelanggan yang sama, serta menghapus sesi setelah masa tidak aktif.
- `systemLog.js` mencatat kejadian proses dan koneksi tanpa menyimpan isi pesan atau kredensial.
- `menuService.js`, `packageService.js`, dan `conversationSession.js` tetap menangani fitur bot yang sudah ada; sesi percakapan umum 5 menit tetap terpisah dari sesi AI 3 menit.

Konfigurasi lokal tersedia sebagai daftar variabel di `.env.example`. File sesi dan log runtime berada di `log/` dan tidak masuk repository.
