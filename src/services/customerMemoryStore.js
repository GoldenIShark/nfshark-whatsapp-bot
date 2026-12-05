const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const MESSAGE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const PROFILE_RETENTION_MS = 60 * 24 * 60 * 60 * 1000;
const MIN_CONTEXT_MESSAGES = 10;
const MAX_CONTEXT_MESSAGES = 24;

function containsSensitiveData(text) {
  const value = String(text || '');
  return /(?:password|kata sandi|passwd|\bsecret\b|api[_ -]?key|access[_ -]?token|refresh[_ -]?token|\btoken\b|\botp\b|kode verifikasi|\bcvv\b|\bcvc\b|nomor kartu|nomor rekening|\bnorek\b|\bpin\b|kartu kredit|kartu debit|payment details|detail pembayaran|data pembayaran|\biban\b|\bswift\b)/i.test(value)
    || /\b(?:\d[ -]*?){13,19}\b/.test(value);
}

function localDateKey(timestamp, timeZone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(timestamp));
}

function createCustomerMemoryStore(options = {}) {
  const databasePath = options.databasePath
    || process.env.CUSTOMER_MEMORY_DB_PATH
    || path.resolve(process.cwd(), 'data', 'customer-memory.sqlite');
  const timeZone = options.timeZone || process.env.CUSTOMER_MEMORY_TIME_ZONE || 'Asia/Jakarta';
  const clock = options.clock || Date.now;

  if (databasePath !== ':memory:') {
    fs.mkdirSync(path.dirname(databasePath), { recursive: true, mode: 0o700 });
  }

  const db = new DatabaseSync(databasePath);
  if (databasePath !== ':memory:') fs.chmodSync(databasePath, 0o600);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS customer_profiles (
      jid TEXT PRIMARY KEY,
      name TEXT,
      last_chat_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS conversation_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jid TEXT NOT NULL REFERENCES customer_profiles(jid) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      local_date TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_messages_customer_time
      ON conversation_messages(jid, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_messages_customer_day
      ON conversation_messages(jid, local_date, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_profiles_last_chat
      ON customer_profiles(last_chat_at);
  `);

  const upsertProfile = db.prepare(`
    INSERT INTO customer_profiles (jid, name, last_chat_at)
    VALUES (?, ?, ?)
    ON CONFLICT(jid) DO UPDATE SET
      name = COALESCE(NULLIF(excluded.name, ''), customer_profiles.name),
      last_chat_at = excluded.last_chat_at
  `);
  const insertMessage = db.prepare(`
    INSERT INTO conversation_messages (jid, role, content, created_at, local_date)
    VALUES (?, ?, ?, ?, ?)
  `);

  function touchCustomer(jid, name, timestamp = clock()) {
    if (!jid) return false;
    const candidate = typeof name === 'string' ? name.trim().slice(0, 100) : null;
    const safeName = candidate && !containsSensitiveData(candidate) ? candidate : null;
    upsertProfile.run(jid, safeName, timestamp);
    return true;
  }

  function recordMessage(jid, role, content, metadata = {}) {
    if (!jid || !['user', 'assistant'].includes(role)) return false;

    const timestamp = Number.isFinite(metadata.createdAt) ? metadata.createdAt : clock();
    const name = role === 'user' && typeof metadata.name === 'string'
      ? metadata.name.trim().slice(0, 100)
      : null;

    if (role === 'user') touchCustomer(jid, name, timestamp);

    const text = String(content || '').trim();
    if (!text || containsSensitiveData(text)) return false;

    if (role === 'assistant') {
      db.prepare(`
        INSERT INTO customer_profiles (jid, name, last_chat_at)
        VALUES (?, NULL, ?)
        ON CONFLICT(jid) DO NOTHING
      `).run(jid, timestamp);
    }

    insertMessage.run(jid, role, text.slice(0, 12000), timestamp, localDateKey(timestamp, timeZone));
    return true;
  }

  function getContext(jid, now = clock()) {
    const today = localDateKey(now, timeZone);
    const count = db.prepare(`
      SELECT COUNT(*) AS total FROM conversation_messages
      WHERE jid = ? AND local_date = ?
    `).get(jid, today).total;

    const rows = count >= MIN_CONTEXT_MESSAGES
      ? db.prepare(`
          SELECT role, content FROM conversation_messages
          WHERE jid = ? AND local_date = ?
          ORDER BY created_at DESC, id DESC LIMIT ?
        `).all(jid, today, MAX_CONTEXT_MESSAGES).reverse()
      : db.prepare(`
          SELECT role, content FROM conversation_messages
          WHERE jid = ?
          ORDER BY created_at DESC, id DESC LIMIT ?
        `).all(jid, MIN_CONTEXT_MESSAGES).reverse();

    return rows.map(({ role, content }) => ({ role, content }));
  }

  function getProfile(jid) {
    return db.prepare('SELECT jid, name, last_chat_at FROM customer_profiles WHERE jid = ?').get(jid) || null;
  }

  function setCustomerName(jid, name) {
    const value = String(name || '').trim().slice(0, 100);
    if (!jid || !value || containsSensitiveData(value) || !getProfile(jid)) return false;
    db.prepare('UPDATE customer_profiles SET name = ? WHERE jid = ?').run(value, jid);
    return true;
  }

  function deleteCustomer(jid) {
    if (!jid) return false;
    return db.prepare('DELETE FROM customer_profiles WHERE jid = ?').run(jid).changes > 0;
  }

  function cleanupExpired(now = clock()) {
    const removeMessages = db.prepare('DELETE FROM conversation_messages WHERE created_at < ?');
    const removeProfiles = db.prepare('DELETE FROM customer_profiles WHERE last_chat_at < ?');
    db.exec('BEGIN');
    try {
      const messages = removeMessages.run(now - MESSAGE_RETENTION_MS).changes;
      const profiles = removeProfiles.run(now - PROFILE_RETENTION_MS).changes;
      db.exec('COMMIT');
      return { messages, profiles };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function close() {
    db.close();
  }

  return {
    recordMessage,
    touchCustomer,
    getContext,
    getProfile,
    setCustomerName,
    deleteCustomer,
    cleanupExpired,
    close,
    databasePath,
  };
}

module.exports = {
  MESSAGE_RETENTION_MS,
  PROFILE_RETENTION_MS,
  MIN_CONTEXT_MESSAGES,
  MAX_CONTEXT_MESSAGES,
  containsSensitiveData,
  createCustomerMemoryStore,
};
