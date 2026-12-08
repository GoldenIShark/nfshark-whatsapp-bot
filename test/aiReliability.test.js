const test = require('node:test');
const assert = require('node:assert/strict');
const { createAiService } = require('../src/services/aiService');
const { handleMessageUpsert } = require('../src/handlers/messageHandler');
const { handleAiMessage } = require('../src/services/aiHandler');

function createMemoryStore() {
  const messages = [];
  return {
    messages,
    recordMessage(jid, role, content) {
      messages.push({ jid, role, content });
      return true;
    },
    getContext() {
      return messages.map(({ role, content }) => ({ role, content }));
    },
    touchCustomer() { return true; },
    cleanupExpired() {},
    close() {},
  };
}

function createLegacySessionStore() {
  return { cleanupExpired() {}, dispose() {} };
}

test('AI retries transient 429 twice, then returns the successful response', async () => {
  let calls = 0;
  const logs = [];
  const service = createAiService({
    client: {
      chat: {
        completions: {
          create: async () => {
            calls += 1;
            if (calls < 3) {
              const error = new Error('provider rate limit');
              error.name = 'RateLimitError';
              error.status = 429;
              throw error;
            }
            return { choices: [{ message: { content: 'Jawaban berhasil' } }] };
          },
        },
      },
    },
    memoryStore: createMemoryStore(),
    legacySessionStore: createLegacySessionStore(),
    retryDelayMs: 0,
    log: async (event, jid, details) => logs.push({ event, jid, details }),
  });

  try {
    assert.equal(await service.getReply('customer', 'Halo'), 'Jawaban berhasil');
    assert.equal(calls, 3);
    assert.equal(logs.filter((entry) => entry.event === 'ai_request_retry').length, 2);
    assert.ok(logs.every((entry) => entry.details.errorMessage !== 'provider rate limit'));
  } finally {
    service.dispose();
  }
});

test('AI stops after two retries and logs a safe summary without request content', async () => {
  let calls = 0;
  const logs = [];
  const service = createAiService({
    client: {
      chat: {
        completions: {
          create: async () => {
            calls += 1;
            const error = new Error('Upstream failed while handling customer conversation: secret prompt text');
            error.name = 'APIError';
            error.status = 503;
            throw error;
          },
        },
      },
    },
    memoryStore: createMemoryStore(),
    legacySessionStore: createLegacySessionStore(),
    retryDelayMs: 0,
    log: async (event, jid, details) => logs.push({ event, jid, details }),
  });

  try {
    assert.equal(await service.getReply('customer', 'secret prompt text'), null);
    assert.equal(calls, 3);
    const failure = logs.find((entry) => entry.event === 'ai_request_failed');
    assert.equal(failure.details.statusCode, 503);
    assert.equal(failure.details.errorType, 'APIError');
    assert.equal(failure.details.errorMessage, 'AI provider server error');
    assert.equal(JSON.stringify(logs).includes('secret prompt text'), false);
  } finally {
    service.dispose();
  }
});

test('greeting without @bot gets a deterministic welcome and is persisted', async () => {
  const stored = [];
  const sent = [];
  let aiCalls = 0;
  await handleMessageUpsert(
    { sendMessage: async (jid, content) => sent.push({ jid, content }) },
    { messages: [{ key: { remoteJid: '628111111111@s.whatsapp.net', id: 'hello-1' }, message: { conversation: 'Halo?' } }] },
    null,
    {
      aiService: {
        recordIncomingMessage: (jid, text) => stored.push({ jid, text }),
        getReply: async () => { aiCalls += 1; return 'AI'; },
      },
      logBot: async () => {},
      seenMessageIds: new Set(),
    },
  );

  assert.deepEqual(stored.map((item) => item.text), ['Halo?']);
  assert.equal(aiCalls, 0);
  assert.match(sent[0].content.text, /Selamat datang di NFShark/);
});

test('budget message with an amount is routed to AI and persisted first', async () => {
  const order = [];
  const sent = [];
  await handleMessageUpsert(
    { sendMessage: async (jid, content) => sent.push({ jid, content }) },
    { messages: [{ key: { remoteJid: '628111111111@s.whatsapp.net', id: 'budget-1' }, message: { conversation: 'Saya punya modal 230k' } }] },
    null,
    {
      aiService: {
        recordIncomingMessage: (jid, text) => { order.push('persist:' + text); return true; },
        getReply: async (jid, text) => { order.push('ai:' + text); return 'Bisa kami bantu cek kebutuhan website Anda.'; },
      },
      logBot: async () => {},
      seenMessageIds: new Set(),
    },
  );

  assert.deepEqual(order, [
    'persist:Saya punya modal 230k',
    'ai:Saya punya modal 230k',
  ]);
  assert.equal(sent[0].content.text, 'Bisa kami bantu cek kebutuhan website Anda.');
});

test('unrelated messages without @bot remain ignored', async () => {
  const sent = [];
  const logs = [];
  let aiCalls = 0;
  await handleMessageUpsert(
    { sendMessage: async (jid, content) => sent.push({ jid, content }) },
    { messages: [{ key: { remoteJid: '628111111111@s.whatsapp.net', id: 'other-1' }, message: { conversation: 'Bagaimana cuaca hari ini?' } }] },
    null,
    {
      aiService: {
        recordIncomingMessage: () => true,
        getReply: async () => { aiCalls += 1; return 'AI'; },
      },
      logBot: async (event) => logs.push(event),
      seenMessageIds: new Set(),
    },
  );

  assert.equal(sent.length, 0);
  assert.equal(aiCalls, 0);
  assert.ok(logs.includes('message_out_of_ai_scope_ignored'));
});


test('@bot prefix is removed before an out-of-scope question reaches AI', async () => {
  const sent = [];
  let receivedPrompt = '';
  await handleMessageUpsert(
    { sendMessage: async (jid, content) => sent.push({ jid, content }) },
    { messages: [{ key: { remoteJid: '628111111111@s.whatsapp.net', id: 'prefix-1' }, message: { conversation: '@bot halo' } }] },
    null,
    {
      aiService: {
        recordIncomingMessage: () => true,
        getReply: async (jid, text) => { receivedPrompt = text; return 'Halo juga.'; },
      },
      logBot: async () => {},
      seenMessageIds: new Set(),
    },
  );

  assert.equal(receivedPrompt, 'halo');
  assert.equal(sent[0].content.text, 'Halo juga.');
});

test('empty or not-yet-processed input does not trigger the fallback message', async () => {
  let aiCalls = 0;
  const sent = [];
  const handled = await handleAiMessage(
    { sock: { sendMessage: async (jid, content) => sent.push(content) }, jid: 'customer', text: '   ' },
    { aiService: { getReply: async () => { aiCalls += 1; return null; } } },
  );

  assert.equal(handled, false);
  assert.equal(aiCalls, 0);
  assert.equal(sent.length, 0);
});


test('AI retries timeout errors and succeeds on the next attempt', async () => {
  let calls = 0;
  const logs = [];
  const service = createAiService({
    client: {
      chat: {
        completions: {
          create: async () => {
            calls += 1;
            if (calls === 1) {
              const error = new Error('request timed out');
              error.name = 'APIConnectionTimeoutError';
              throw error;
            }
            return { choices: [{ message: { content: 'Pulih setelah timeout' } }] };
          },
        },
      },
    },
    memoryStore: createMemoryStore(),
    legacySessionStore: createLegacySessionStore(),
    retryDelayMs: 0,
    log: async (event, jid, details) => logs.push({ event, jid, details }),
  });

  try {
    assert.equal(await service.getReply('customer', 'Pertanyaan'), 'Pulih setelah timeout');
    assert.equal(calls, 2);
    assert.equal(logs[0].event, 'ai_request_retry');
    assert.equal(logs[0].details.errorMessage, 'Request timed out');
  } finally {
    service.dispose();
  }
});
