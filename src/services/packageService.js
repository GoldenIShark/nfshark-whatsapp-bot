const {
  sendButtons,
  sendList,
  sendUrlButtons,
} = require('baileys-buttons');

const ADMIN_WHATSAPP_NUMBER = '6289630984238';

const PACKAGES = [
  {
    id: 'ringan',
    name: 'Ringan',
    price: 'Rp100.000',
    priceNote: 'Harga referensi pada data paket NFShark.',
    estimate: '1-3 hari kerja',
    features: [
      '1 halaman website',
      'Responsive untuk HP',
      'Desain sederhana',
      'Informasi/profil',
      'Tombol kontak',
      'Animasi sederhana',
      'Hosting website statis',
    ],
    revision: 'Revisi terbatas; jumlah dan ketentuan dikonfirmasi sebelum pemesanan.',
    maintenance: '1 bulan',
  },
  {
    id: 'populer',
    name: 'Populer',
    price: 'Rp225.000',
    priceNote: 'Harga referensi; konfirmasi harga final kepada admin sebelum pemesanan.',
    estimate: '3-5 hari kerja',
    features: [
      'Website bisnis',
      'Beberapa section/halaman',
      'Informasi produk atau jasa',
      'Galeri',
      'Kontak dan lokasi',
      'Responsive',
      'Desain lebih custom',
    ],
    revision: 'Batas revisi mengikuti kesepakatan sebelum pemesanan.',
    maintenance: '2 bulan',
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 'Rp500.000',
    priceNote: 'Harga referensi; konfirmasi harga final kepada admin sebelum pemesanan.',
    estimate: '5-7 hari kerja',
    features: [
      'Website lebih lengkap dengan beberapa halaman',
      'Katalog atau portofolio',
      'Animasi/interaksi ringan',
      'Desain custom',
      'Responsive dan optimasi tampilan',
    ],
    revision: 'Batas revisi mengikuti kesepakatan sebelum pemesanan.',
    maintenance: '4 bulan',
  },
  {
    id: 'custom',
    name: 'Custom',
    price: 'Mulai Rp100.000',
    priceNote: 'Harga akhir menyesuaikan kebutuhan dan tingkat kesulitan; perlu kesepakatan.',
    estimate: 'Menyesuaikan kebutuhan dan tingkat kesulitan',
    features: [
      'Desain sesuai kebutuhan',
      'Halaman dan fitur tambahan',
      'Struktur website khusus',
      'Penyesuaian tampilan dan permintaan khusus',
    ],
    revision: 'Cakupan revisi disepakati berdasarkan ruang lingkup proyek.',
    maintenance: 'Mengikuti harga akhir yang disepakati',
  },
];

const PACKAGE_BY_ID = new Map(PACKAGES.map((packageInfo) => [packageInfo.id, packageInfo]));

function createPackageService(senders = {}) {
  const sendButtonsMessage = senders.sendButtons || sendButtons;
  const sendListMessage = senders.sendList || sendList;
  const sendUrlButtonsMessage = senders.sendUrlButtons || sendUrlButtons;

  async function sendPackageList(sock, jid) {
    try {
      await sendListMessage(sock, jid, {
        text: 'Pilih paket pembuatan website untuk melihat harga referensi dan cakupannya.',
        buttonText: 'Lihat paket',
        sections: [
          {
            title: 'Paket pembuatan website',
            rows: PACKAGES.map((packageInfo) => ({
              id: `package_detail_${packageInfo.id}`,
              title: packageInfo.name,
              description: `${packageInfo.price} · ${packageInfo.estimate}`,
            })),
          },
        ],
      });
    } catch (err) {
      console.error('Gagal mengirim daftar paket:', err.message);
      await sock.sendMessage(jid, {
        text:
          '*PAKET PEMBUATAN WEBSITE*\n\n' +
          PACKAGES.map((packageInfo) => `- ${packageInfo.name}: ${packageInfo.price}`).join('\n') +
          '\n\nKetik *ringan*, *populer*, *premium*, atau *custom* untuk melihat detail.\n' +
          'Ketik *menu* untuk kembali ke menu utama.',
      });
    }
  }

  async function sendPackageDetails(sock, jid, packageId) {
    const packageInfo = PACKAGE_BY_ID.get(packageId);
    if (!packageInfo) return;

    const details =
      `*PAKET ${packageInfo.name.toUpperCase()}*\n` +
      `Harga referensi: ${packageInfo.price}\n` +
      `${packageInfo.priceNote}\n` +
      `Estimasi: ${packageInfo.estimate}\n` +
      `Pemeliharaan gratis: ${packageInfo.maintenance}\n\n` +
      '*Cakupan yang tercantum*\n' +
      packageInfo.features.map((feature) => `- ${feature}`).join('\n') +
      `\n\nBatas revisi: ${packageInfo.revision}\n` +
      'Domain tidak termasuk. Detail hosting selain yang disebut pada paket, fitur tambahan, dan ruang lingkup akhir dikonfirmasi sebelum pemesanan.\n\n' +
      'Pilih paket ini untuk meninjau ringkasan sebelum membuka chat admin.';

    try {
      await sendButtonsMessage(sock, jid, {
        title: `Paket ${packageInfo.name}`,
        text: details,
        footer: 'NFShark Assistant',
        buttons: [
          { id: `package_review_${packageInfo.id}`, displayText: 'Pilih paket ini' },
          { id: 'package_list', displayText: 'Paket lain' },
          { id: 'menu_main', displayText: 'Menu utama' },
        ],
        ai: false,
      });
    } catch (err) {
      console.error('Gagal mengirim tombol detail paket:', err.message);
      await sock.sendMessage(jid, {
        text: `${details}\n\nKetik *pilih ${packageInfo.id}* untuk meninjau ringkasan.`,
      });
    }
  }

  async function sendOrderSummary(sock, jid, packageId) {
    const packageInfo = PACKAGE_BY_ID.get(packageId);
    if (!packageInfo) return;

    const summary =
      '*RINGKASAN MINAT PAKET*\n' +
      `- Paket: ${packageInfo.name}\n` +
      `- Harga referensi: ${packageInfo.price}\n` +
      `- Estimasi: ${packageInfo.estimate}\n` +
      `- Pemeliharaan gratis: ${packageInfo.maintenance}\n` +
      `- Revisi: ${packageInfo.revision}\n` +
      '- Domain: tidak termasuk\n\n' +
      'Harga dan cakupan akhir perlu dikonfirmasi dengan NFShark. Ringkasan ini belum dikirim. Jika sudah sesuai, lanjutkan ke chat admin; WhatsApp akan menyiapkan pesan untuk Anda tinjau dan kirim sendiri.';

    try {
      await sendButtonsMessage(sock, jid, {
        text: summary,
        footer: 'Periksa ringkasan sebelum melanjutkan',
        buttons: [
          { id: `package_contact_${packageInfo.id}`, displayText: 'Lanjut ke admin' },
          { id: 'package_list', displayText: 'Ubah paket' },
          { id: 'menu_main', displayText: 'Menu utama' },
        ],
        ai: false,
      });
    } catch (err) {
      console.error('Gagal mengirim tombol ringkasan:', err.message);
      await sock.sendMessage(jid, {
        text: `${summary}\n\nKetik *hubungi admin ${packageInfo.id}* untuk membuka chat admin.`,
      });
    }
  }

  async function sendAdminLink(sock, jid, packageId) {
    const packageInfo = PACKAGE_BY_ID.get(packageId);
    if (!packageInfo) return;

    const message =
      `Halo NFShark, saya ingin membahas Paket ${packageInfo.name}. ` +
      `Harga referensi yang saya lihat: ${packageInfo.price}. ` +
      'Mohon konfirmasi harga final, cakupan, batas revisi, dan kebutuhan domain/hosting sebelum pemesanan.';
    const url = `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

    try {
      await sendUrlButtonsMessage(sock, jid, {
        text: 'Buka chat NFShark melalui tombol ini. Pesan hanya akan terkirim setelah Anda meninjaunya dan menekan Kirim di WhatsApp.',
        buttons: [{ displayText: 'Buka chat admin', url }],
        ai: false,
      });
    } catch (err) {
      console.error('Gagal mengirim tombol kontak admin:', err.message);
      await sock.sendMessage(jid, {
        text: `Buka tautan berikut untuk meninjau dan mengirim pesan kepada admin:\n${url}`,
      });
    }
  }

  async function handleSelection(sock, jid, selection) {
    if (selection === 'package_list') {
      await sendPackageList(sock, jid);
      return true;
    }

    const match = /^package_(detail|review|contact)_([a-z]+)$/.exec(selection);
    if (!match) return false;

    const [, action, packageId] = match;
    if (!PACKAGE_BY_ID.has(packageId)) return false;

    if (action === 'detail') await sendPackageDetails(sock, jid, packageId);
    if (action === 'review') await sendOrderSummary(sock, jid, packageId);
    if (action === 'contact') await sendAdminLink(sock, jid, packageId);
    return true;
  }

  async function handleText(sock, jid, text) {
    if (text === 'paket' || text === 'paket website') {
      await sendPackageList(sock, jid);
      return true;
    }

    const packageNames = PACKAGES.map((packageInfo) => packageInfo.id).join('|');
    const match = new RegExp(`^(?:(pilih|hubungi admin)\\s+)?(${packageNames})$`).exec(text);
    if (match) {
      const [, action, packageId] = match;
      if (action === 'pilih') await sendOrderSummary(sock, jid, packageId);
      else if (action === 'hubungi admin') await sendAdminLink(sock, jid, packageId);
      else await sendPackageDetails(sock, jid, packageId);
      return true;
    }

    if (text === 'paket lain' || text === 'ubah paket') {
      await sendPackageList(sock, jid);
      return true;
    }

    return false;
  }

  return {
    handleSelection,
    handleText,
    sendPackageList,
  };
}

const packageService = createPackageService();

module.exports = {
  ADMIN_WHATSAPP_NUMBER,
  PACKAGES,
  createPackageService,
  ...packageService,
};