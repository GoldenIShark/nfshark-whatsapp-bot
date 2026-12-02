const { connectWhatsApp } = require('../whatsapp/connection');

async function startBot() {
  await connectWhatsApp();
}

module.exports = { startBot };
