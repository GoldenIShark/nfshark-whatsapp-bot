// src/services/aiHandler.js
// Routing pesan ke AI sesuai cakupan dan aturan integrasi

const aiService = require('./aiService');
const { logBot } = require('./systemLog');
const { FALLBACK_MESSAGE } = aiService;

function isWebsiteTopic(text) {
  const lower = String(text || '').toLowerCase();
  if (/\bnfshark\b/.test(lower)) return true;

  const website = /\b(?:website|situs web|web site)\b/.test(lower);
  const relatedContext = /\b(?:buat|membuat|pembuatan|bikin|pesan|memesan|order|layanan|paket|domain|hosting|revisi|portofolio|fitur|desain|struktur|pengembangan|brief|masalah|error|tampilan|mobile|harga|biaya|pembayaran|admin|custom)\b/.test(lower);
  return website && relatedContext;
}

function isGreeting(text) {
  return /^(?:halo|hai|hi|hello|selamat\s+(?:pagi|siang|sore|malam))[!?.,\s]*$/i.test(String(text || '').trim());
}

function isWebsiteBudgetInquiry(text) {
  const value = String(text || '').toLowerCase();
  const mentionsBudget = /\b(?:modal|budget|anggaran|dana|budgeting)\b/.test(value);
  const mentionsAmount = /(?:rp\s*)?\d+(?:[.,]\d+)?\s*(?:k|rb|ribu|jt|juta)?\b|\b(?:ribu|juta)\b/.test(value);
  return mentionsBudget && mentionsAmount;
}

function isBotPrefix(text) {
  return /^@bot[ \t]+\S[\s\S]*$/.test(String(text || ''));
}

function extractBotQuestion(text) {
  return String(text || '').replace(/^@bot[ \t]+/, '').trim();
}

async function handleAiMessage({ sock, jid, text }, dependencies = {}) {\n  if (!String(text || '').trim()) return false;
  const service = dependencies.aiService || aiService;
  const logger = dependencies.logBot || logBot;
  try {
    const reply = typeof service.getReply === 'function'
      ? await service.getReply(jid, text)
      : await service.askAI({ jid, prompt: text });
    const response = typeof reply === 'string' ? reply.trim() : '';
    await sock.sendMessage(jid, { text: response || FALLBACK_MESSAGE });
  } catch (err) {
    try {
      await logger('ai_request_failed', jid, { errorType: err?.name || 'Error' });
    } catch {
      // Logging failures must not suppress the customer fallback.
    }
    await sock.sendMessage(jid, { text: FALLBACK_MESSAGE });
  }
}

module.exports = { isWebsiteTopic, isGreeting, isWebsiteBudgetInquiry, isBotPrefix, extractBotQuestion, handleAiMessage };
