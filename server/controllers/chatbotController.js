const defaultDb = require('../config/database');
const {
  STORE_INFO,
  SPICE_LEVELS,
  ORDER_GUIDE,
  DEFAULT_SUGGESTIONS,
} = require('../data/chatbotKnowledge');

const STOP_WORDS = new Set([
  'ada', 'apa', 'aja', 'saja', 'apakah', 'berapa', 'berapakah', 'harga', 'harganya',
  'cek', 'menu', 'daftar', 'lihat', 'mau', 'pesan', 'order', 'beli', 'info', 'tolong',
  'dong', 'ya', 'yah', 'kak', 'min', 'admin', 'bot', 'yang', 'untuk', 'buat', 'di',
  'ke', 'dari', 'dan', 'atau', 'dengan', 'ini', 'itu', 'gak', 'ga', 'nggak', 'tidak',
  'kah', 'sih', 'nih', 'tuh', 'bisa', 'rekomendasi', 'rekomendasiin', 'carikan', 'cari',
  'punya', 'jual', 'tersedia', 'ready', 'masih',
]);

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatRupiah(amount) {
  return `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;
}

function mapMenuRow(row) {
  return {
    id: row.id_menu,
    name: String(row.nama_menu || '').trim(),
    description: String(row.deskripsi || '').trim(),
    price: Number(row.harga),
    category: String(row.kategori || '').trim(),
    image: row.gambar || '',
    available: Boolean(row.tersedia),
  };
}

function extractKeywords(normalizedText) {
  return normalizedText
    .split(' ')
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

function parseBudget(normalizedText) {
  const match = normalizedText.match(/(\d+(?:[.,]\d+)?)\s*(rb|ribu|k)?\b/);
  if (!match) return null;

  let raw = match[1].replace(',', '.');
  const unit = match[2];

  if (!unit && /^\d{1,3}\.\d{3}$/.test(raw)) {
    return Number(raw.replace('.', ''));
  }

  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return null;

  if (unit) return Math.round(num * 1000);
  if (num < 100) return Math.round(num * 1000);
  return Math.round(num);
}

function findMatchingMenus(menus, keywords) {
  if (!keywords.length) return [];

  const scored = menus
    .map((menu) => {
      const nameLower = normalizeText(menu.name);
      const descLower = normalizeText(menu.description);
      const catLower = normalizeText(menu.category);

      let score = 0;
      let nameCatMatches = 0;
      for (const kw of keywords) {
        if (nameLower.includes(kw)) {
          score += 3;
          nameCatMatches += 1;
        } else if (catLower.includes(kw)) {
          score += 2;
          nameCatMatches += 1;
        } else if (descLower.includes(kw)) {
          score += 1;
        }
      }

      return { menu, score, nameCatMatches };
    })
    .filter((entry) => {
      if (keywords.length >= 2) {
        return entry.nameCatMatches >= 2;
      }
      return entry.score > 0;
    })
    .sort((a, b) => b.nameCatMatches - a.nameCatMatches || b.score - a.score || a.menu.price - b.menu.price);

  return scored.map((entry) => entry.menu);
}

function isGreeting(text) {
  return /^(halo|hai|hi|hei|hello|pagi|siang|sore|malam|assalamualaikum|permisi|p|tes|test)(\s+(min|admin|kak|bot|geprek))?$/.test(text);
}

function hasStoreInfoIntent(text) {
  return /(jam\s*buka|jam\s*operasional|operasional|buka\s*jam|tutup\s*jam|kapan\s*(buka|tutup)|hari\s*minggu|libur|alamat|lokasi|dimana|di\s*mana|tempat(nya)?|kontak|whatsapp|wa\b|telepon|telp|no\s*hp|nomor|hubungi)/.test(text);
}

function hasOrderIntent(text) {
  return /(cara\s*(pesan|order|beli|checkout)|gimana\s*(pesan|order|beli)|bagaimana\s*(pesan|order|beli)|alur\s*pesan|checkout|keranjang|pembayaran|bayar|antar|delivery|ambil\s*sendiri|pickup)/.test(text);
}

function hasSpiceIntent(text) {
  return /(level\s*pedas|tingkat\s*(pedas|kepedasan)|takaran\s*sambal|pedas(nya)?|pedes|kepedasan|cabai|level\s*[1-3]|tidak\s*pedas|nggak\s*pedas|gak\s*pedas|anti\s*pedas|ekstra\s*pedas|super\s*pedas|sedikit|sedang|banyak)/.test(text);
}

function hasPriceIntent(text) {
  return /(harga|berapa|biaya|tarif|murah|termurah|hemat|budget|under|di\s*bawah|dibawah|terjangkau|\d+\s*(rb|ribu|k)\b)/.test(text);
}

function hasMenuIntent(text) {
  return /(menu|paket|minuman|minum|tambahan|extra|lauk|makanan|makan|rekomendasi|terlaris|best\s*seller|jual\s*apa|ada\s*apa|tersedia|stok|es\s*teh|nurdin|nutrisari|bakso|nasi|mie|sambal|geprek|lava|daun\s*jeruk|ayam)/.test(text);
}

function buildSpiceRecommendation(text, menus) {
  if (/(tidak\s*pedas|nggak\s*pedas|gak\s*pedas|anti\s*pedas|pemula|ringan|santai|sedikit|level\s*1|\b1\b)/.test(text)) {
    const level1 = SPICE_LEVELS[0];
    const recommended = menus.filter((m) => m.category === 'Paket Geprek').slice(0, 2);
    return {
      reply: `Untuk kamu yang suka pedas ringan, pilih **${level1.label}**:\n• ${level1.description}\n\nKamu bisa langsung memilih atau mengubah level pedas untuk menu **Paket Geprek** di halaman **Keranjang** sebelum checkout!`,
      intent: 'spice_recommendation',
      suggestions: ['Daftar Menu', 'Cek Harga', 'Cara Pesan'],
      menus: recommended,
      context: {},
    };
  }

  if (/(sedang|standar|biasa|lumayan|level\s*2|\b2\b)/.test(text)) {
    const level2 = SPICE_LEVELS[1];
    const recommended = menus.filter((m) => m.category === 'Paket Geprek').slice(0, 3);
    return {
      reply: `Pilihan pas buat kamu adalah **${level2.label}**:\n• ${level2.description}\n\nKamu bisa mengatur level pedasnya langsung di halaman **Keranjang** sebelum checkout!`,
      intent: 'spice_recommendation',
      suggestions: ['Daftar Menu', 'Menu Minuman', 'Cara Pesan'],
      menus: recommended,
      context: {},
    };
  }

  if (/(banyak|super|ekstra|extra|lava|mantap|banget|nampol|gila|level\s*3|\b3\b)/.test(text)) {
    const level3 = SPICE_LEVELS[2];
    const recommended = menus.filter((m) => /lava|sambal|es teh/i.test(m.name)).slice(0, 3);
    return {
      reply: `Siap tantangan pedas! Pilih **${level3.label}**:\n• ${level3.description}\n\nAtur langsung di halaman **Keranjang** untuk Paket Geprek, dan kamu juga bisa tambah **Sambal** ekstra atau **Es Teh** biar makin mantap!`,
      intent: 'spice_recommendation',
      suggestions: ['Menu Minuman', 'Tambahan EXTRA', 'Cara Pesan'],
      menus: recommended,
      context: {},
    };
  }

  return null;
}

function buildNotFoundResponse(queryLabel) {
  return {
    reply: `Maaf, untuk saat ini menu "${queryLabel}" belum tersedia atau sedang kosong di daftar kami.\n\nKamu bisa melihat menu lain yang tersedia, atau usulkan menu baru langsung ke tim Geprek Mahasiswa lewat WhatsApp (${STORE_INFO.phone}).`,
    intent: 'menu_not_found',
    suggestions: ['Daftar Menu', 'Menu Hemat', 'Usulkan Menu via WA'],
    menus: [],
    whatsappUrl: STORE_INFO.whatsappUrl,
    context: {},
  };
}

function createChatbotHandler(db = defaultDb) {
  async function loadAvailableMenus() {
    const { data, error } = await db
      .from('menu')
      .select('id_menu, nama_menu, deskripsi, harga, kategori, gambar, tersedia')
      .eq('tersedia', true)
      .order('id_menu', { ascending: true });

    if (error) throw error;
    return (data || []).map(mapMenuRow);
  }

  return async function postChatbot(req, res) {
    const rawMessage = req.body?.message;
    const prevContext = req.body?.context && typeof req.body.context === 'object'
      ? req.body.context
      : {};

    if (!rawMessage || typeof rawMessage !== 'string' || !rawMessage.trim()) {
      return res.status(400).json({
        message: 'Pesan tidak boleh kosong.',
        reply: 'Silakan ketik pertanyaanmu dulu ya, misalnya tentang menu, harga, level pedas, atau jam buka.',
        intent: 'invalid_input',
        suggestions: DEFAULT_SUGGESTIONS,
        menus: [],
        context: {},
      });
    }

    const text = normalizeText(rawMessage);

    try {
      const menus = await loadAvailableMenus();

      // 1. Cek greeting lebih dulu sebelum query DB berat dipakai untuk filter
      if (isGreeting(text)) {
        return res.json({
          reply: `Halo! Selamat datang di **${STORE_INFO.name}** 🍗🔥\nSaya asisten virtual siap membantumu cek menu, harga, level pedas, jam operasional, dan cara pesan. Mau tanya apa hari ini?`,
          intent: 'greeting',
          suggestions: DEFAULT_SUGGESTIONS,
          menus: [],
          context: {},
        });
      }

      // 2. Tangani follow-up multi-turn jika user tidak langsung pindah topik utama
      const switchingTopic =
        hasStoreInfoIntent(text) ||
        hasOrderIntent(text) ||
        /(murah|termurah|hemat|budget|under|di\s*bawah|dibawah)/.test(text) ||
        /^daftar menu$|^menu$|^cek harga$|^level pedas$|^jam buka$|^cara pesan$/.test(text);

      if (!switchingTopic && prevContext.awaiting === 'spice_preference') {
        const spiceFollowUp = buildSpiceRecommendation(text, menus);
        if (spiceFollowUp) {
          return res.json(spiceFollowUp);
        }
      }

      if (!switchingTopic && prevContext.awaiting === 'budget_amount') {
        const budget = parseBudget(text);
        if (budget !== null) {
          const affordable = menus.filter((m) => m.price <= budget);
          if (!affordable.length) {
            return res.json({
              reply: `Saat ini belum ada menu dengan harga di bawah ${formatRupiah(budget)}. Harga termurah kami mulai dari ${menus.length ? formatRupiah(Math.min(...menus.map((m) => m.price))) : 'Rp 1.000'}.`,
              intent: 'budget_menu',
              suggestions: ['Menu Hemat', 'Daftar Menu', 'Cek Harga'],
              menus: [],
              context: {},
            });
          }
          return res.json({
            reply: `Ini pilihan menu yang pas dengan budget maksimal ${formatRupiah(budget)}:`,
            intent: 'budget_menu',
            suggestions: ['Level Pedas', 'Cara Pesan', 'Daftar Menu'],
            menus: affordable.slice(0, 6),
            context: {},
          });
        }
      }

      if (!switchingTopic && prevContext.awaiting === 'price_item') {
        const keywords = extractKeywords(text);
        const matched = findMatchingMenus(menus, keywords);
        if (matched.length) {
          const lines = matched.slice(0, 5).map((m) => `• **${m.name}** — ${formatRupiah(m.price)}`);
          return res.json({
            reply: `Berikut daftar harga menu yang kamu tanyakan:\n${lines.join('\n')}`,
            intent: 'price_check',
            suggestions: ['Level Pedas', 'Cara Pesan', 'Daftar Menu'],
            menus: matched.slice(0, 5),
            context: {},
          });
        }
        return res.json(buildNotFoundResponse(rawMessage.trim()));
      }

      // 3. Jam operasional, lokasi, & kontak
      if (hasStoreInfoIntent(text)) {
        return res.json({
          reply: `Berikut informasi resmi **${STORE_INFO.name}**:\n\n🕒 **Jam Operasional:** ${STORE_INFO.hours} (${STORE_INFO.closedDay})\n📍 **Alamat:** ${STORE_INFO.address}\n📞 **WhatsApp:** ${STORE_INFO.phone}`,
          intent: 'store_info',
          suggestions: ['Daftar Menu', 'Cara Pesan', 'Level Pedas'],
          menus: [],
          whatsappUrl: STORE_INFO.whatsappUrl,
          context: {},
        });
      }

      // 4. Cara pesan
      if (hasOrderIntent(text)) {
        return res.json({
          reply: `Cara pesan di **${STORE_INFO.name}** gampang banget:\n\n${ORDER_GUIDE.join('\n')}\n\nButuh bantuan langsung atau pesan banyak? Hubungi WA kami di ${STORE_INFO.phone}.`,
          intent: 'order_guide',
          suggestions: ['Daftar Menu', 'Level Pedas', 'Jam Buka'],
          menus: [],
          context: {},
        });
      }

      // 5. Cek harga spesifik / budget (prioritas sebelum general spice info jika mengandung "harga"/"berapa")
      if (hasPriceIntent(text)) {
        const budget = parseBudget(text);
        if (budget !== null && !/level\s*[0-5]/.test(text)) {
          const affordable = menus.filter((m) => m.price <= budget);
          if (!affordable.length) {
            const minPrice = menus.length ? Math.min(...menus.map((m) => m.price)) : 0;
            return res.json({
              reply: `Maaf, belum ada menu tersedia dengan harga hingga ${formatRupiah(budget)}. Harga menu kami mulai dari ${formatRupiah(minPrice)}.`,
              intent: 'budget_menu',
              suggestions: ['Daftar Menu', 'Menu Hemat', 'Level Pedas'],
              menus: [],
              context: {},
            });
          }
          return res.json({
            reply: `Ini rekomendasi menu dengan harga maksimal ${formatRupiah(budget)}:`,
            intent: 'budget_menu',
            suggestions: ['Level Pedas', 'Cara Pesan', 'Daftar Menu'],
            menus: affordable.slice(0, 6),
            context: {},
          });
        }

        if (/(murah|termurah|hemat|terjangkau|paling\s*murah)/.test(text)) {
          const sortedCheap = [...menus].sort((a, b) => a.price - b.price);
          const paketCheap = sortedCheap.filter((m) => m.category === 'Paket Geprek');
          const picks = (paketCheap.length ? paketCheap : sortedCheap).slice(0, 4);
          return res.json({
            reply: `Pilihan hemat mahasiswa yang paling ramah kantong (mulai ${formatRupiah(sortedCheap[0]?.price || 1000)} untuk tambahan & ${formatRupiah(paketCheap[0]?.price || 11000)} untuk paket):`,
            intent: 'budget_menu',
            suggestions: ['Tambahan EXTRA', 'Menu Minuman', 'Cara Pesan'],
            menus: picks,
            context: {},
          });
        }

        const keywords = extractKeywords(text);
        if (keywords.length) {
          const matched = findMatchingMenus(menus, keywords);
          if (!matched.length) {
            return res.json(buildNotFoundResponse(rawMessage.trim()));
          }
          const lines = matched.slice(0, 5).map((m) => `• **${m.name}** — ${formatRupiah(m.price)}`);
          return res.json({
            reply: `Ini harga menu yang cocok dengan pencarianmu:\n${lines.join('\n')}`,
            intent: 'price_check',
            suggestions: ['Level Pedas', 'Cara Pesan', 'Daftar Menu'],
            menus: matched.slice(0, 5),
            context: {},
          });
        }

        if (!menus.length) {
          return res.json({
            reply: 'Saat ini belum ada data menu yang tersedia di sistem. Silakan hubungi WhatsApp kami untuk info harga terbaru.',
            intent: 'price_check',
            suggestions: ['Jam Buka', 'Usulkan Menu via WA'],
            menus: [],
            whatsappUrl: STORE_INFO.whatsappUrl,
            context: {},
          });
        }

        const prices = menus.map((m) => m.price);
        const minPrice = Math.min(...prices);
        const maxPrice = Math.max(...prices);
        return res.json({
          reply: `Harga menu di **${STORE_INFO.name}** mulai dari **${formatRupiah(minPrice)}** hingga **${formatRupiah(maxPrice)}** (Paket Geprek mulai Rp 11.000).\n\nMenu mana yang ingin kamu cek harganya? (Contoh: *Ayam Daun Jeruk*, *Es Teh*, atau *budget 12rb*)`,
          intent: 'price_clarification',
          suggestions: ['Ayam Geprek Cabe Merah', 'Ayam Daun Jeruk', 'Menu Hemat', 'Es Teh'],
          menus: menus.filter((m) => m.category === 'Paket Geprek').slice(0, 3),
          context: { awaiting: 'price_item' },
        });
      }

      // 6. Informasi Level Pedas
      if (hasSpiceIntent(text) && !/cabe\s*merah|saus\s*lava/.test(text)) {
        const directRec = buildSpiceRecommendation(text, menus);
        if (directRec && !/level\s*pedas|tingkat\s*(pedas|kepedasan)|takaran\s*sambal|pilihan\s*level/.test(text)) {
          return res.json(directRec);
        }

        const levelLines = SPICE_LEVELS.map((s) => `• **${s.label}**: ${s.description}`);
        return res.json({
          reply: `Kami menyediakan **3 pilihan level pedas** (takaran sambal) untuk menu **Paket Geprek**:\n\n${levelLines.join('\n')}\n\nKamu bisa langsung memilih atau mengubah level pedasnya di halaman **Keranjang**! Mau saya rekomendasikan yang cocok dengan seleramu?`,
          intent: 'spice_levels',
          suggestions: ['Level 1 (Sedikit)', 'Level 2 (Sedang)', 'Level 3 (Banyak)', 'Daftar Menu'],
          menus: [],
          context: { awaiting: 'spice_preference' },
        });
      }

      // 7. Daftar Menu & Filter Kategori / Pencarian Item
      if (hasMenuIntent(text)) {
        if (/(minum|minuman|haus|segar|dingin)/.test(text) && !/ayam|paket|geprek|nasi|mie/.test(text)) {
          const drinks = menus.filter((m) => m.category.toLowerCase() === 'minuman');
          return res.json({
            reply: drinks.length
              ? 'Berikut pilihan minuman segar yang tersedia:'
              : 'Maaf, menu minuman sedang kosong saat ini.',
            intent: 'menu_category',
            suggestions: ['Paket Geprek', 'Tambahan EXTRA', 'Cek Harga'],
            menus: drinks,
            context: {},
          });
        }

        if (/(tambahan|extra|pelengkap|side)/.test(text) && !/paket|geprek/.test(text)) {
          const extras = menus.filter((m) => m.category.toLowerCase().includes('extra'));
          return res.json({
            reply: extras.length
              ? 'Ini menu Tambahan EXTRA untuk melengkapi pesananmu:'
              : 'Maaf, menu tambahan sedang kosong saat ini.',
            intent: 'menu_category',
            suggestions: ['Paket Geprek', 'Menu Minuman', 'Cara Pesan'],
            menus: extras,
            context: {},
          });
        }

        if (/(paket\s*geprek|rekomendasi|terlaris|best\s*seller|favorit|unggulan)/.test(text)) {
          const paket = menus.filter((m) => m.category.toLowerCase().includes('paket'));
          const picks = (paket.length ? paket : menus).slice(0, 4);
          return res.json({
            reply: 'Ini menu **Paket Geprek** andalan dan paling laris di Geprek Mahasiswa:',
            intent: 'menu_recommendation',
            suggestions: ['Tambahan EXTRA', 'Menu Minuman', 'Level Pedas'],
            menus: picks,
            context: {},
          });
        }

        // Pencarian item spesifik (misal: "ayam daun jeruk", "nurdin", "bakso")
        const keywords = extractKeywords(text);
        if (keywords.length && !/^(menu|makanan|makan|semua)$/.test(text)) {
          const matched = findMatchingMenus(menus, keywords);
          if (!matched.length) {
            return res.json(buildNotFoundResponse(rawMessage.trim()));
          }
          return res.json({
            reply: `Kami menemukan ${matched.length} menu yang sesuai dengan "${rawMessage.trim()}":`,
            intent: 'menu_search',
            suggestions: ['Cek Harga', 'Level Pedas', 'Cara Pesan'],
            menus: matched.slice(0, 6),
            context: {},
          });
        }

        if (!menus.length) {
          return res.json(buildNotFoundResponse('menu saat ini'));
        }

        const paket = menus.filter((m) => m.category.toLowerCase().includes('paket'));
        const extrasCount = menus.filter((m) => m.category.toLowerCase().includes('extra')).length;
        const drinksCount = menus.filter((m) => m.category.toLowerCase() === 'minuman').length;

        return res.json({
          reply: `Kami punya **${menus.length} menu tersedia** hari ini (Paket Geprek, ${extrasCount} Tambahan EXTRA, dan ${drinksCount} Minuman). Ini paket terpopuler kami — klik kartu menu untuk lihat detailnya!`,
          intent: 'menu_list',
          suggestions: ['Tambahan EXTRA', 'Menu Minuman', 'Menu Hemat', 'Level Pedas'],
          menus: (paket.length ? paket : menus).slice(0, 6),
          context: {},
        });
      }

      // 8. Jika user mengetik kata benda menu di luar daftar (misal "soto", "burger", "bakmi")
      const fallbackKeywords = extractKeywords(text);
      if (fallbackKeywords.length) {
        const directMatch = findMatchingMenus(menus, fallbackKeywords);
        if (directMatch.length) {
          return res.json({
            reply: `Berikut menu yang cocok dengan "${rawMessage.trim()}":`,
            intent: 'menu_search',
            suggestions: ['Cek Harga', 'Level Pedas', 'Cara Pesan'],
            menus: directMatch.slice(0, 5),
            context: {},
          });
        }

        if (text.split(' ').length <= 4) {
          return res.json(buildNotFoundResponse(rawMessage.trim()));
        }
      }

      // 9. Smart fallback untuk pertanyaan tidak dikenali
      return res.json({
        reply: `Maaf, saya belum memahami maksud pertanyaanmu.\n\nKamu bisa menanyakan seputar **Daftar Menu**, **Harga**, **Level Pedas**, **Jam Buka**, atau **Cara Pesan**. Atau pilih topik cepat di bawah ini!`,
        intent: 'fallback',
        suggestions: DEFAULT_SUGGESTIONS,
        menus: [],
        context: {},
      });
    } catch (error) {
      console.error('postChatbot:', error.message);
      return res.status(500).json({
        message: 'Terjadi kesalahan saat memproses pesan chatbot.',
        reply: `Maaf, sistem sedang mengalami gangguan mengambil data menu terbaru. Jam buka kami ${STORE_INFO.hours} (${STORE_INFO.closedDay}), WA: ${STORE_INFO.phone}.`,
        intent: 'server_error',
        suggestions: ['Jam Buka', 'Cara Pesan'],
        menus: [],
        context: {},
      });
    }
  };
}

module.exports = {
  createChatbotHandler,
  postChatbot: createChatbotHandler(defaultDb),
  normalizeText,
  parseBudget,
};
