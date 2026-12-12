import { demoMenu } from '../data/menu';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/$/, '');

const OFFLINE_STORE = {
  hours: 'Senin – Sabtu: 08.30 – 17.00 WIB (Minggu: Tutup)',
  address: 'Jl. Pembangunan No.117, Padang Bulan, Kec. Medan Baru, Kota Medan, Sumatera Utara 20155',
  phone: '0895-1044-6329',
  whatsappUrl: 'https://wa.me/6289510446329',
};

export async function sendChatMessage(message, context = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/chatbot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, context }),
    });
  } catch {
    const err = new Error('Tidak dapat terhubung ke server chatbot.');
    err.isNetworkError = true;
    throw err;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(data?.reply || data?.message || `Permintaan gagal (${response.status}).`);
    err.payload = data;
    throw err;
  }

  return data;
}

export function buildOfflineFallback(message) {
  const text = String(message || '').toLowerCase();

  if (/jam|buka|tutup|alamat|lokasi|wa|kontak/.test(text)) {
    return {
      reply: `Server sedang offline, namun ini informasi resmi toko kami:\n\n🕒 **Jam Buka:** ${OFFLINE_STORE.hours}\n📍 **Alamat:** ${OFFLINE_STORE.address}\n📞 **WhatsApp:** ${OFFLINE_STORE.phone}`,
      intent: 'offline_store_info',
      suggestions: ['Daftar Menu', 'Level Pedas', 'Cara Pesan'],
      menus: [],
      whatsappUrl: OFFLINE_STORE.whatsappUrl,
      context: {},
      offline: true,
    };
  }

  if (/pedas|level/.test(text)) {
    return {
      reply: 'Server sedang offline. Pilihan level pedas kami untuk menu Paket Geprek tersedia dari **Level 1 (Sedikit)**, **Level 2 (Sedang)**, hingga **Level 3 (Banyak)** dan bisa langsung diubah di halaman **Keranjang**!',
      intent: 'offline_spice',
      suggestions: ['Daftar Menu', 'Jam Buka'],
      menus: [],
      context: {},
      offline: true,
    };
  }

  if (/menu|harga|paket|rekomendasi/.test(text)) {
    return {
      reply: `Server sedang offline, berikut beberapa menu demo kami. Untuk info stok terbaru hubungi WA ${OFFLINE_STORE.phone}:`,
      intent: 'offline_menu',
      suggestions: ['Jam Buka', 'Level Pedas'],
      menus: demoMenu,
      whatsappUrl: OFFLINE_STORE.whatsappUrl,
      context: {},
      offline: true,
    };
  }

  return {
    reply: `Maaf, server sedang tidak dapat dijangkau saat ini. Kamu tetap bisa melihat menu demo di website, atau hubungi kami langsung:\n\n🕒 ${OFFLINE_STORE.hours}\n📞 WhatsApp: ${OFFLINE_STORE.phone}`,
    intent: 'offline_fallback',
    suggestions: ['Daftar Menu', 'Jam Buka', 'Level Pedas'],
    menus: [],
    whatsappUrl: OFFLINE_STORE.whatsappUrl,
    context: {},
    offline: true,
  };
}
