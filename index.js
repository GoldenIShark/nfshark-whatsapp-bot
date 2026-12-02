const { startBot } = require('./src/core/startBot');

process.on('uncaughtException', (err) => {
  console.error('Error tidak tertangani:', err.message);
});

process.on('unhandledRejection', (err) => {
  console.error('Promise ditolak:', err?.message || err);
});

startBot();
