const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createChatbotHandler, parseBudget } = require('../controllers/chatbotController');

const SAMPLE_MENUS = [
  {
    id_menu: 1,
    nama_menu: 'Ayam Geprek Cabe Merah + Nasi + Mie',
    deskripsi: 'Ayam krispi sambal merah pedas dengan nasi',
    harga: '11000.00',
    kategori: 'Paket Geprek',
    gambar: 'https://sgirtdtdlrjkzamvjghf.supabase.co/storage/v1/object/public/menu-images/ayam%20nasi%20mie.jpeg',
    tersedia: true,
  },
  {
    id_menu: 2,
    nama_menu: 'Ayam Saus Lava + Nasi + Mie',
    deskripsi: 'Ayam krispi saus lava dan nasi',
    harga: '11000.00',
    kategori: 'Paket Geprek',
    gambar: 'https://sgirtdtdlrjkzamvjghf.supabase.co/storage/v1/object/public/menu-images/ayam%20nasi%20mie%20saus%20lava.jpeg',
    tersedia: true,
  },
  {
    id_menu: 3,
    nama_menu: 'Ayam Geprek Daun Jeruk',
    deskripsi: 'Ayam geprek sambal merah dengan nasi aromatik',
    harga: '14000.00',
    kategori: 'Paket Geprek',
    gambar: 'https://sgirtdtdlrjkzamvjghf.supabase.co/storage/v1/object/public/menu-images/paket%20spesial%20daun%20jeruk.jpeg',
    tersedia: true,
  },
  {
    id_menu: 4,
    nama_menu: 'Bakso goreng',
    deskripsi: 'Bakso goreng renyah dan gurih yang cocok sebagai pelengkap lauk ayam geprek.',
    harga: '1000.00',
    kategori: 'Tambahan EXTRA',
    gambar: 'https://sgirtdtdlrjkzamvjghf.supabase.co/storage/v1/object/public/menu-images/bakso.jpeg',
    tersedia: true,
  },
  {
    id_menu: 5,
    nama_menu: 'Nasi Tambah',
    deskripsi: 'Porsi tambahan nasi putih hangat dan pulen agar makan makin kenyang.',
    harga: '3000.00',
    kategori: 'Tambahan EXTRA',
    gambar: 'https://sgirtdtdlrjkzamvjghf.supabase.co/storage/v1/object/public/menu-images/nasi.jpeg',
    tersedia: true,
  },
  {
    id_menu: 6,
    nama_menu: 'Sambal',
    deskripsi: 'Tambahan sambal geprek pedas nendang bagi pencinta rasa ekstra pedas.',
    harga: '2000.00',
    kategori: 'Tambahan EXTRA',
    gambar: 'https://sgirtdtdlrjkzamvjghf.supabase.co/storage/v1/object/public/menu-images/sambal.jpeg',
    tersedia: true,
  },
  {
    id_menu: 7,
    nama_menu: 'Mie Goreng',
    deskripsi: 'Tambahan mie goreng berbumbu gurih sebagai pelengkap paket makan.',
    harga: '2000.00',
    kategori: 'Tambahan EXTRA',
    gambar: 'https://sgirtdtdlrjkzamvjghf.supabase.co/storage/v1/object/public/menu-images/mie.jpeg',
    tersedia: true,
  },
  {
    id_menu: 8,
    nama_menu: 'Es Teh',
    deskripsi: 'Minuman es teh manis dingin yang menyegarkan setelah menyantap hidangan pedas.',
    harga: '3000.00',
    kategori: 'MINUMAN',
    gambar: 'https://sgirtdtdlrjkzamvjghf.supabase.co/storage/v1/object/public/menu-images/teh.jpeg',
    tersedia: true,
  },
  {
    id_menu: 9,
    nama_menu: 'NurDin (Nutrisari jeruk Dingin)',
    deskripsi: 'Minuman es perasan jeruk segar dengan rasa manis asam yang pas untuk melepas dahaga.',
    harga: '5000.00',
    kategori: 'MINUMAN',
    gambar: 'https://sgirtdtdlrjkzamvjghf.supabase.co/storage/v1/object/public/menu-images/NurDin.jpeg',
    tersedia: true,
  },
  {
    id_menu: 10,
    nama_menu: 'Ayam ',
    deskripsi: 'Potongan ayam goreng tepung krispi yang digeprek dengan sambal pedas mantap, disajikan tanpa nasi.',
    harga: '8000.00',
    kategori: 'Tambahan EXTRA',
    gambar: 'https://sgirtdtdlrjkzamvjghf.supabase.co/storage/v1/object/public/menu-images/ayam%20saja.jpeg',
    tersedia: true,
  },
];

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function createMockDb(rows = SAMPLE_MENUS) {
  return {
    from(table) {
      assert.equal(table, 'menu');
      let filterTersedia = null;
      return {
        select() { return this; },
        eq(col, val) {
          if (col === 'tersedia') filterTersedia = val;
          return this;
        },
        async order() {
          const filtered = filterTersedia === null ? rows : rows.filter((r) => r.tersedia === filterTersedia);
          return { data: filtered, error: null };
        },
      };
    },
  };
}

describe('Chatbot Controller Unit Tests', () => {
  it('parses Indonesian budget expressions correctly', () => {
    assert.equal(parseBudget('budget 10rb'), 10000);
    assert.equal(parseBudget('di bawah 15k'), 15000);
    assert.equal(parseBudget('maksimal 12.000'), 12000);
    assert.equal(parseBudget('uang 5 ribu'), 5000);
    assert.equal(parseBudget('menu enak'), null);
  });

  it('returns 400 for empty or whitespace-only message', async () => {
    const handler = createChatbotHandler(createMockDb());
    const res = createMockRes();

    await handler({ body: { message: '   ' } }, res);

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.intent, 'invalid_input');
    assert.ok(res.body.suggestions.length > 0);
  });

  it('responds warmly to greetings', async () => {
    const handler = createChatbotHandler(createMockDb());
    const res = createMockRes();

    await handler({ body: { message: 'Halo min' } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.intent, 'greeting');
    assert.match(res.body.reply, /Geprek Mahasiswa/);
  });

  it('returns Paket Geprek menus on Daftar Menu query', async () => {
    const handler = createChatbotHandler(createMockDb());
    const res = createMockRes();

    await handler({ body: { message: 'Daftar Menu' } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.intent, 'menu_list');
    assert.equal(res.body.menus.length, 3);
    assert.equal(res.body.menus[0].name, 'Ayam Geprek Cabe Merah + Nasi + Mie');
    assert.equal(res.body.menus[0].price, 11000);
  });

  it('filters MINUMAN and Tambahan EXTRA categories', async () => {
    const handler = createChatbotHandler(createMockDb());

    const drinkRes = createMockRes();
    await handler({ body: { message: 'Menu Minuman' } }, drinkRes);
    assert.equal(drinkRes.body.intent, 'menu_category');
    assert.equal(drinkRes.body.menus.length, 2);
    assert.ok(drinkRes.body.menus.some((m) => m.name.includes('Es Teh')));

    const extraRes = createMockRes();
    await handler({ body: { message: 'Tambahan EXTRA' } }, extraRes);
    assert.equal(extraRes.body.intent, 'menu_category');
    assert.equal(extraRes.body.menus.length, 5);
    assert.ok(extraRes.body.menus.some((m) => m.name === 'Ayam'));
  });

  it('filters budget menu queries', async () => {
    const handler = createChatbotHandler(createMockDb());
    const res = createMockRes();

    await handler({ body: { message: 'menu di bawah 5rb' } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.intent, 'budget_menu');
    assert.ok(res.body.menus.length > 0);
    assert.ok(res.body.menus.every((m) => m.price <= 5000));
  });

  it('answers specific item price queries and multi-turn price clarification', async () => {
    const handler = createChatbotHandler(createMockDb());

    const directRes = createMockRes();
    await handler({ body: { message: 'harga ayam daun jeruk berapa?' } }, directRes);
    assert.equal(directRes.body.intent, 'price_check');
    assert.match(directRes.body.reply, /14\.000/);
    assert.equal(directRes.body.menus[0].id, 3);

    const askRes = createMockRes();
    await handler({ body: { message: 'Cek Harga' } }, askRes);
    assert.equal(askRes.body.intent, 'price_clarification');
    assert.equal(askRes.body.context.awaiting, 'price_item');

    const followUpRes = createMockRes();
    await handler({ body: { message: 'NurDin', context: askRes.body.context } }, followUpRes);
    assert.equal(followUpRes.body.intent, 'price_check');
    assert.match(followUpRes.body.reply, /5\.000/);
  });

  it('answers spice levels and handles multi-turn spice preference follow-up', async () => {
    const handler = createChatbotHandler(createMockDb());

    const levelRes = createMockRes();
    await handler({ body: { message: 'Level Pedas' } }, levelRes);
    assert.equal(levelRes.body.intent, 'spice_levels');
    assert.match(levelRes.body.reply, /Level 1 \(Sedikit\)/);
    assert.match(levelRes.body.reply, /Level 2 \(Sedang\)/);
    assert.match(levelRes.body.reply, /Level 3 \(Banyak\)/);
    assert.match(levelRes.body.reply, /Keranjang/);
    assert.equal(levelRes.body.context.awaiting, 'spice_preference');

    const followUpRes = createMockRes();
    await handler({ body: { message: 'Level 3 (Banyak)', context: levelRes.body.context } }, followUpRes);
    assert.equal(followUpRes.body.intent, 'spice_recommendation');
    assert.match(followUpRes.body.reply, /Level 3 \(Banyak\)/);
  });

  it('answers official store hours, address, and WhatsApp contact', async () => {
    const handler = createChatbotHandler(createMockDb());
    const res = createMockRes();

    await handler({ body: { message: 'Jam Buka hari Minggu?' } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.intent, 'store_info');
    assert.match(res.body.reply, /08\.30 – 17\.00 WIB/);
    assert.match(res.body.reply, /Minggu: Tutup/);
    assert.match(res.body.reply, /0895-1044-6329/);
  });

  it('handles unavailable/unknown menu items with empathy and WhatsApp link', async () => {
    const handler = createChatbotHandler(createMockDb());
    const res = createMockRes();

    await handler({ body: { message: 'ada nasi goreng?' } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.intent, 'menu_not_found');
    assert.match(res.body.whatsappUrl, /wa\.me\/6289510446329/);
    assert.ok(res.body.suggestions.includes('Usulkan Menu via WA'));
  });

  it('returns fallback for unrecognized conversational sentences', async () => {
    const handler = createChatbotHandler(createMockDb());
    const res = createMockRes();

    await handler({ body: { message: 'apakah hari ini cuaca di medan cerah banget ya' } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.intent, 'fallback');
  });

  it('returns HTTP 500 gracefully when database query fails', async () => {
    const failingDb = {
      from() {
        return {
          select() { return this; },
          eq() { return this; },
          async order() {
            return { data: null, error: new Error('DB connection refused') };
          },
        };
      },
    };
    const handler = createChatbotHandler(failingDb);
    const res = createMockRes();

    await handler({ body: { message: 'Daftar Menu' } }, res);

    assert.equal(res.statusCode, 500);
    assert.equal(res.body.intent, 'server_error');
    assert.match(res.body.reply, /08\.30 – 17\.00 WIB/);
  });
});
