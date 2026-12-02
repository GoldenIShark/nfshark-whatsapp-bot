const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
} = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const readline = require('readline');

const logger = require('../config/logger');
const { registerMessageHandler } = require('../handlers/messageHandler');

const RECONNECT_DELAY_MS = 3000;
let metodeTerpilih = null;
let nomorTerpilih = '';

function tanya(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => {
    rl.close();
    resolve(answer);
  }));
}

async function pilihLogin() {
  console.log('\nPilih metode login:');
  console.log('1. QR code');
  console.log('2. Kode pairing (8 digit)');
  metodeTerpilih = (await tanya('Masukkan pilihan (1/2): ')).trim();

  if (metodeTerpilih === '2') {
    nomorTerpilih = (await tanya(
      'Masukkan nomor WA dengan kode negara, tanpa +, contoh 628123456789: '
    )).replace(/\D/g, '');
  }
}

async function startSocket(sudahLoginAwal) {
  const { state, saveCreds } = await useMultiFileAuthState('auth_info');
  const sudahLogin = state.creds.registered;

  const sock = makeWASocket({
    auth: state,
    logger,
    printQRInTerminal: false,
  });

  sock.ev.on('creds.update', saveCreds);
  const disposeMessageHandler = registerMessageHandler(sock);
  let pairingDiminta = false;

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    console.log('[debug]', JSON.stringify({ connection, qr: !!qr, statusCode: lastDisconnect?.error?.output?.statusCode }));

    if (qr && !sudahLogin && metodeTerpilih === '1') {
      console.log('Scan QR berikut dengan WhatsApp:');
      qrcode.generate(qr, { small: true });
    }

    if (!sudahLogin && metodeTerpilih === '2' && !pairingDiminta && connection === 'connecting') {
      pairingDiminta = true;
      setTimeout(async () => {
        try {
          const kode = await sock.requestPairingCode(nomorTerpilih);
          console.log('\nKode pairing kamu:', kode);
          console.log(
            'Buka WhatsApp > Perangkat Tertaut > Tautkan perangkat > Tautkan dengan nomor telepon, lalu masukkan kode di atas.\n'
          );
        } catch (err) {
          console.error('Gagal meminta kode pairing:', err.message);
        }
      }, 3000);
    }

    if (connection === 'close') {
      disposeMessageHandler();
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const pesan = lastDisconnect?.error?.message;
      console.log(`Koneksi tertutup. statusCode=${statusCode} pesan=${pesan}`);

      if (statusCode === DisconnectReason.loggedOut) {
        console.log('Sesi keluar. Hapus folder auth_info lalu jalankan ulang.');
        return;
      }

      setTimeout(() => startSocket(sudahLoginAwal), RECONNECT_DELAY_MS);
    } else if (connection === 'open') {
      console.log('Bot tersambung!');
    }
  });
}

async function connectWhatsApp() {
  const { state } = await useMultiFileAuthState('auth_info');
  if (!state.creds.registered) {
    await pilihLogin();
  } else {
    metodeTerpilih = '1';
  }
  await startSocket(state.creds.registered);
}

module.exports = { connectWhatsApp };
