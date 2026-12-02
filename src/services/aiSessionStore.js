// src/services/aiSessionStore.js
// Penyimpanan riwayat AI per pelanggan, penghapusan otomatis, dan antrean operasi

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function createAiSessionStore({ directory, timeoutMs = 180000 }) {
  fs.mkdirSync(directory, { recursive: true });
  const timers = new Map();
  let disposed = false;

  function safeJid(jid) {
    return crypto.createHash('sha256').update(String(jid)).digest('hex');
  }

  function getFile(jid) {
    return path.join(directory, `${safeJid(jid)}.json`);
  }

  function cancelExpiry(jid) {
    const timer = timers.get(jid);
    if (timer) clearTimeout(timer);
    timers.delete(jid);
  }

  function scheduleExpiry(jid) {
    cancelExpiry(jid);
    if (disposed) return;
    const timer = setTimeout(() => {
      timers.delete(jid);
      try {
        fs.unlinkSync(getFile(jid));
      } catch {
        // Expiry cleanup is best-effort.
      }
    }, timeoutMs);
    timer.unref?.();
    timers.set(jid, timer);
  }

  function load(jid) {
    const file = getFile(jid);
    try {
      const stat = fs.statSync(file);
      if (Date.now() - stat.mtimeMs > timeoutMs) {
        fs.unlinkSync(file);
        cancelExpiry(jid);
        return [];
      }
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!Array.isArray(data)) return [];
      fs.utimesSync(file, new Date(), new Date());
      scheduleExpiry(jid);
      return data;
    } catch {
      return [];
    }
  }

  function save(jid, history) {
    try {
      fs.writeFileSync(getFile(jid), JSON.stringify(history), { encoding: 'utf8', mode: 0o600 });
      scheduleExpiry(jid);
    } catch {
      // Persistence failures must not stop message handling.
    }
  }

  function clear(jid) {
    cancelExpiry(jid);
    try {
      fs.unlinkSync(getFile(jid));
    } catch {
      // Clearing a missing or inaccessible session is best-effort.
    }
  }

  function cleanupExpired() {
    try {
      for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
        const file = path.join(directory, entry.name);
        try {
          if (Date.now() - fs.statSync(file).mtimeMs > timeoutMs) fs.unlinkSync(file);
        } catch {
          // Skip files that disappear or cannot be inspected.
        }
      }
    } catch {
      // Cleanup is best-effort.
    }
  }

  function dispose() {
    disposed = true;
    for (const timer of timers.values()) clearTimeout(timer);
    timers.clear();
  }

  return { load, save, clear, cleanupExpired, dispose, safeJid, getFile };
}

module.exports = { createAiSessionStore };
