const { sendMainMenu } = require('../services/menuService');
const packageService = require('../services/packageService');
const { createConversationSessionManager } = require('../services/conversationSession');
const { getMessageInput, getRawMessageText } = require('../utils/messageParser');
const { isWebsiteTopic, isGreeting, isWebsiteBudgetInquiry, isBotPrefix, extractBotQuestion, handleAiMessage } = require('../services/aiHandler');
const aiMemory = require('../services/aiService');
const { logBot } = require('../services/systemLog');

const seenMessageIds = new Set();
const pendingMessageIds = new Set();
const MAX_SEEN_MESSAGE_IDS = 5000;

async function writeLog(logger, event, jid, details = {}) {
  try {
    await logger(event, jid, details);
  } catch {
    // Logging failures must not interrupt message processing.
  }
}

async function sendSelectionResponse(sock, jid, selection) {
  if (selection === 'menu_paket' || selection === '1') {
    await packageService.sendPackageList(sock, jid);
    return;
  }

  if (selection === 'menu_langganan' || selection === '2') {
    await sock.sendMessage(jid, {
      text: 'Layanan Langganan Paket Website khusus pelanggan yang sudah memiliki website buatan NFShark akan disiapkan pada tahap berikutnya.\n\nKetik *menu* untuk kembali ke menu utama.',
    });
    return;
  }

  if (selection === 'menu_main') {
    await sendMainMenu(sock, jid);
    return;
  }

  await packageService.handleSelection(sock, jid, selection);
}

async function handleMessageUpsert(sock, { messages }, sessionManager, dependencies = {}) {
  const logger = dependencies.logBot || logBot;
  const memory = dependencies.aiService || aiMemory;
  const seenIds = dependencies.seenMessageIds || seenMessageIds;
  for (const msg of messages || []) {
    let from;
    let pendingKey;
    try {
      if (!msg?.message || msg.key?.fromMe) continue;

      from = msg.key?.remoteJid;
      if (!from || from === 'status@broadcast' || from.endsWith('@g.us')) {
        continue;
      }

      const messageId = msg.key?.id;
      const dedupeKey = messageId ? `${from}:${messageId}` : null;
      if (dedupeKey && (seenIds.has(dedupeKey) || pendingMessageIds.has(dedupeKey))) {
        await writeLog(logger, 'message_duplicate_ignored', from);
        continue;
      }
      if (dedupeKey) {
        pendingMessageIds.add(dedupeKey);
        pendingKey = dedupeKey;
      }

      sessionManager?.refresh(from);
      const input = getMessageInput(msg.message);
      const rawText = getRawMessageText(msg.message);
      const incomingText = String(rawText || input.text || '').trim();
      if (incomingText && typeof memory.recordIncomingMessage === 'function') {
        await memory.recordIncomingMessage(from, incomingText, msg.pushName);
      } else if (typeof memory.touchCustomer === 'function') {
        await memory.touchCustomer(from, msg.pushName);
      }

      // Tandai sebagai sudah diterima hanya setelah upaya penyimpanan riwayat dilakukan.
      if (dedupeKey) {
        seenIds.add(dedupeKey);
        if (seenIds === seenMessageIds && seenIds.size > MAX_SEEN_MESSAGE_IDS) {
          seenIds.delete(seenIds.values().next().value);
        }
      }

      if (input.selection) {
        await sendSelectionResponse(sock, from, input.selection);
        continue;
      }

      if (await packageService.handleText(sock, from, input.text)) {
        continue;
      }

      if (input.text === 'menu') {
        await sendMainMenu(sock, from);
        continue;
      }

      if (input.text === '1') {
        await sendSelectionResponse(sock, from, 'menu_paket');
        continue;
      }

      if (input.text === '2') {
        await sendSelectionResponse(sock, from, 'menu_langganan');
        continue;
      }

      if (input.text === 'cek bot') {
        await sock.sendMessage(from, { text: 'Bot aktif dan berjalan normal.' });
        continue;
      }

      // --- Integrasi AI ---
      // Sapaan singkat dijawab langsung tanpa membuka percakapan AI di luar cakupan.
      if (isGreeting(input.text || rawText)) {
        await sock.sendMessage(from, {
          text: 'Halo! Selamat datang di NFShark. Ada yang bisa kami bantu terkait pembuatan website? Ketik *menu* untuk melihat layanan.',
        });
        continue;
      }

      // Awalan @bot diproses lebih dahulu agar prefix selalu dihapus sebelum dikirim ke AI.
      if (isBotPrefix(rawText)) {
        const pertanyaan = extractBotQuestion(rawText);
        if (pertanyaan.length > 0) {
          await handleAiMessage({ sock, jid: from, text: pertanyaan }, {
            aiService: dependencies.aiService,
            logBot: logger,
          });
        }
        // Jika hanya @bot tanpa pertanyaan, abaikan tanpa fallback.
        continue;
      }

      // Pesan tentang website/NFShark dan indikasi anggaran pemesanan website tidak memerlukan @bot.
      if (isWebsiteTopic(rawText) || isWebsiteBudgetInquiry(rawText)) {
        await handleAiMessage({ sock, jid: from, text: rawText.trim() }, {
          aiService: dependencies.aiService,
          logBot: logger,
        });
        continue;
      }
      // 3. Di luar cakupan: abaikan tanpa balasan
      await writeLog(logger, 'message_out_of_ai_scope_ignored', from);
      continue;
    } catch (err) {
      await writeLog(logger, 'message_processing_failed', from, { errorType: err?.name || 'Error' });
      console.error('Gagal memproses pesan.');
    } finally {
      if (pendingKey) pendingMessageIds.delete(pendingKey);
    }
  }
}

function registerMessageHandler(sock, sessionOptions) {
  const sessionManager = createConversationSessionManager(sock, sessionOptions);
  const originalSendMessage = sock.sendMessage.bind(sock);
  const memory = aiMemory;

  sock.sendMessage = async (jid, content, ...args) => {
    const result = await originalSendMessage(jid, content, ...args);
    if (typeof jid === 'string' && !jid.endsWith('@g.us') && typeof content?.text === 'string') {
      memory.recordOutgoingMessage(jid, content.text);
    }
    return result;
  };

  const handleUpdate = (update) => {
    handleMessageUpsert(sock, update, sessionManager).catch((err) => {
      console.error('Gagal memproses pembaruan pesan:', err.message);
    });
  };

  sock.ev.on('messages.upsert', handleUpdate);

  return () => {
    sessionManager.dispose();
    sock.sendMessage = originalSendMessage;
    sock.ev.off?.('messages.upsert', handleUpdate);
  };
}

module.exports = { registerMessageHandler, handleMessageUpsert, sendSelectionResponse };
