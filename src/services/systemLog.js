const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const config = require('../config/aiConfig');

const LOG_DIRECTORY = path.resolve(process.cwd(), 'log', 'sistem');
const LOG_FILE_PATTERN = /^(?:bot|koneksi)-(\d{4}-\d{2}-\d{2})\.log$/;
const DETAIL_KEYS = ['statusCode', 'errorType', 'errorMessage', 'attempt', 'state', 'reason'];
let lastRetentionCheck = '';

function safeId(jid) {
  return crypto.createHash('sha256').update(String(jid)).digest('hex').slice(0, 12);
}

async function cleanOldLogs() {
  const today = new Date().toISOString().slice(0, 10);
  if (lastRetentionCheck === today) return;
  lastRetentionCheck = today;

  try {
    await fs.mkdir(LOG_DIRECTORY, { recursive: true });
    const files = await fs.readdir(LOG_DIRECTORY, { withFileTypes: true });
    const retentionMs = config.systemLogRetentionDays * 24 * 60 * 60 * 1000;
    await Promise.all(files.map(async (file) => {
      const match = file.isFile() && LOG_FILE_PATTERN.exec(file.name);
      if (!match) return;
      const age = Date.now() - Date.parse(`${match[1]}T00:00:00.000Z`);
      if (age > retentionMs) await fs.unlink(path.join(LOG_DIRECTORY, file.name));
    }));
  } catch {
    // Kegagalan log tidak boleh memengaruhi proses utama bot.
  }
}

async function append(target, event, jid, details = {}) {
  try {
    await cleanOldLogs();
    await fs.mkdir(LOG_DIRECTORY, { recursive: true });
    const date = new Date().toISOString().slice(0, 10);
    const record = {
      timestamp: new Date().toISOString(),
      event,
      ...(jid ? { customer: safeId(jid) } : {}),
    };
    for (const key of DETAIL_KEYS) {
      if (details[key] !== undefined && details[key] !== null) record[key] = details[key];
    }
    await fs.appendFile(path.join(LOG_DIRECTORY, `${target}-${date}.log`), `${JSON.stringify(record)}\n`, {
      encoding: 'utf8',
      mode: 0o600,
    });
  } catch {
    // Kegagalan log tidak boleh memengaruhi proses utama bot.
  }
}

module.exports = {
  initialize: cleanOldLogs,
  logBot: (event, jid, details) => append('bot', event, jid, details),
  logConnection: (event, details) => append('koneksi', event, '', details),
  safeId,
};