const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  MESSAGE_RETENTION_MS,
  PROFILE_RETENTION_MS,
  createCustomerMemoryStore,
} = require('../src/services/customerMemoryStore');

function setup(t, initialTime = Date.UTC(2026, 11, 5, 10, 0, 0)) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nfshark-memory-'));
  let now = initialTime;
  const store = createCustomerMemoryStore({
    databasePath: path.join(directory, 'memory.sqlite'),
    clock: () => now,
    timeZone: 'Asia/Jakarta',
  });
  t.after(() => {
    store.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });
  return { store, setNow: (value) => { now = value; }, now: () => now };
}

test('database kosong menghasilkan konteks kosong', (t) => {
  const { store } = setup(t);
  assert.deepEqual(store.getContext('628111111111@s.whatsapp.net'), []);
});

test('pesan lebih dari satu bulan dihapus', (t) => {
  const { store, now } = setup(t);
  const jid = '628111111111@s.whatsapp.net';
  store.recordMessage(jid, 'user', 'Pesan lama', { createdAt: now() - MESSAGE_RETENTION_MS - 1 });
  store.recordMessage(jid, 'user', 'Pesan baru', { createdAt: now() });
  const result = store.cleanupExpired(now());
  assert.equal(result.messages, 1);
  assert.deepEqual(store.getContext(jid).map((item) => item.content), ['Pesan baru']);
});

test('profil kedaluwarsa setelah dua bulan tanpa chat', (t) => {
  const { store, now } = setup(t);
  const jid = '628222222222@s.whatsapp.net';
  store.recordMessage(jid, 'user', 'Halo', { createdAt: now() - PROFILE_RETENTION_MS - 1 });
  store.cleanupExpired(now());
  assert.equal(store.getProfile(jid), null);
});

test('chat baru memperbarui waktu terakhir dan mempertahankan profil', (t) => {
  const { store, now } = setup(t);
  const jid = '628333333333@s.whatsapp.net';
  store.recordMessage(jid, 'user', 'Halo', { name: 'Pelanggan', createdAt: now() - 40 * 86400000 });
  store.recordMessage(jid, 'user', 'Saya kembali', { createdAt: now() });
  store.cleanupExpired(now());
  assert.equal(store.getProfile(jid).name, 'Pelanggan');
  assert.equal(store.getProfile(jid).last_chat_at, now());
});

test('konteks mengambil sepuluh pesan terakhir jika pesan hari ini kurang dari sepuluh', (t) => {
  const { store, now } = setup(t);
  const jid = '628444444444@s.whatsapp.net';
  const yesterday = now() - 86400000;
  for (let i = 1; i <= 3; i++) {
    store.recordMessage(jid, 'user', `Kemarin ${i}`, { createdAt: yesterday + i });
  }
  for (let i = 1; i <= 9; i++) {
    store.recordMessage(jid, 'user', `Hari ini ${i}`, { createdAt: now() + i });
  }
  const context = store.getContext(jid, now() + 100);
  assert.equal(context.length, 10);
  assert.equal(context[0].content, 'Kemarin 3');
  assert.equal(context.at(-1).content, 'Hari ini 9');
});

test('konteks dibatasi maksimal 24 pesan dari hari ini', (t) => {
  const { store, now } = setup(t);
  const jid = '628555555555@s.whatsapp.net';
  store.recordMessage(jid, 'user', 'Pesan kemarin', { createdAt: now() - 86400000 });
  for (let i = 1; i <= 30; i++) {
    store.recordMessage(jid, 'user', `Hari ini ${i}`, { createdAt: now() + i });
  }
  const context = store.getContext(jid, now() + 100);
  assert.equal(context.length, 24);
  assert.equal(context[0].content, 'Hari ini 7');
  assert.equal(context.at(-1).content, 'Hari ini 30');
});

test('teks yang terdeteksi memuat kredensial atau data pembayaran tidak disimpan', (t) => {
  const { store, now } = setup(t);
  const jid = '628666666666@s.whatsapp.net';
  assert.equal(store.recordMessage(jid, 'user', 'Kode OTP 123456', { createdAt: now() }), false);
  assert.deepEqual(store.getContext(jid), []);
  assert.ok(store.getProfile(jid));
});

test('database mempertahankan data setelah koneksi dibuka ulang', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nfshark-memory-restart-'));
  const databasePath = path.join(directory, 'memory.sqlite');
  const jid = '628777777777@s.whatsapp.net';
  const first = createCustomerMemoryStore({ databasePath, timeZone: 'Asia/Jakarta' });
  first.recordMessage(jid, 'user', 'Riwayat tetap ada', { name: 'Pelanggan' });
  first.close();

  const second = createCustomerMemoryStore({ databasePath, timeZone: 'Asia/Jakarta' });
  assert.deepEqual(second.getContext(jid).map((item) => item.content), ['Riwayat tetap ada']);
  assert.equal(second.getProfile(jid).name, 'Pelanggan');
  second.close();
  fs.rmSync(directory, { recursive: true, force: true });
});

test('chat non-teks tetap memperbarui waktu aktivitas profil', (t) => {
  const { store, now, setNow } = setup(t);
  const jid = '628888888888@s.whatsapp.net';
  store.touchCustomer(jid, 'Nama pelanggan');
  const firstChat = store.getProfile(jid).last_chat_at;
  setNow(now() + 1000);
  store.touchCustomer(jid);
  assert.equal(store.getProfile(jid).last_chat_at, firstChat + 1000);
  assert.equal(store.getProfile(jid).name, 'Nama pelanggan');
});
