const { sendButtons } = require('baileys-buttons');

async function sendMainMenu(sock, jid) {
  try {
    await sendButtons(sock, jid, {
      title: 'NFSHARK | LAYANAN',
      text:
        'Selamat datang di layanan NFShark.\n\n' +
        'Silakan pilih layanan yang ingin Anda ketahui:',
      footer: 'NFShark Assistant',
      buttons: [
        {
          id: 'menu_paket',
          displayText: 'Paket Pembuatan Website',
        },
        {
          id: 'menu_langganan',
          displayText: 'Langganan Paket Website',
        },
      ],
      ai: false,
    });
  } catch (err) {
    console.error('Gagal mengirim tombol menu:', err.message);
    await sock.sendMessage(jid, {
      text:
        '*NFSHARK | LAYANAN*\n\n' +
        'Silakan pilih layanan dengan membalas angka:\n\n' +
        '1. Paket Pembuatan Website\n' +
        '2. Langganan Paket Website\n\n' +
        'Ketik *menu* untuk membuka menu kembali.',
    });
  }
}

module.exports = { sendMainMenu };
