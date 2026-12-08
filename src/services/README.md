# Services

- `aiService.js` mengirim permintaan ke API OpenAI-compatible, mengambil konteks percakapan dari SQLite, menerapkan aturan jawaban NFShark, timeout, dan fallback.
- `customerMemoryStore.js` menyimpan pesan teks masuk/keluar dan profil pelanggan per nomor menggunakan SQLite; menerapkan retensi riwayat 30 hari, profil 60 hari sejak chat terakhir, serta pengambilan konteks 10–24 pesan.
- `aiSessionStore.js` hanya dipakai untuk membersihkan berkas sesi JSON lama yang tersisa dari versi sebelumnya; konteks AI utama memakai SQLite.
- `systemLog.js` mencatat kejadian proses dan koneksi tanpa menyimpan isi pesan atau kredensial.
- `menuService.js`, `packageService.js`, dan `conversationSession.js` tetap menangani fitur bot yang sudah ada; sesi percakapan umum 5 menit tetap terpisah dari memori pelanggan.

Database SQLite default berada di `data/customer-memory.sqlite`. Atur `CUSTOMER_MEMORY_DB_PATH` untuk memakai lokasi persisten pada hosting. Database, WAL, dan SHM tidak boleh di-commit.
