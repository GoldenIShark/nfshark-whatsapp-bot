const DEFAULT_INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000;
const CLOSING_MESSAGE =
  'Terima kasih sudah menghubungi NFShark. Percakapan ini ditutup karena tidak ada aktivitas selama 5 menit.\n\n' +
  'Ketik *menu* untuk memulai kembali.';

function createConversationSessionManager(sock, options = {}) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_INACTIVITY_TIMEOUT_MS;
  const setTimer = options.setTimer ?? setTimeout;
  const clearTimer = options.clearTimer ?? clearTimeout;
  const sessions = new Map();
  let disposed = false;

  function refresh(jid) {
    if (disposed) return;

    const previousSession = sessions.get(jid);
    if (previousSession) clearTimer(previousSession.timer);

    const session = { timer: null };
    session.timer = setTimer(() => {
      if (sessions.get(jid) !== session) return;

      sessions.delete(jid);
      Promise.resolve()
        .then(() => sock.sendMessage(jid, { text: CLOSING_MESSAGE }))
        .catch((err) => {
          console.error('Gagal mengirim pesan penutup:', err?.message || err);
        });
    }, timeoutMs);

    sessions.set(jid, session);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;

    for (const session of sessions.values()) {
      clearTimer(session.timer);
    }
    sessions.clear();
  }

  return { refresh, dispose };
}

module.exports = {
  CLOSING_MESSAGE,
  DEFAULT_INACTIVITY_TIMEOUT_MS,
  createConversationSessionManager,
};