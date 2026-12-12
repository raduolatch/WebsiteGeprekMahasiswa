const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const supabase = require('../config/database');
const { createPesanan, getAllPesanan } = require('../controllers/pesananController');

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

describe('Pesanan Spice Level Tests', () => {
  const originalFrom = supabase.from.bind(supabase);

  afterEach(() => {
    supabase.from = originalFrom;
  });

  it('saves level_pedas per item, supports same menu with different spice levels, and nulls non-Paket items', async () => {
    const insertedDetails = [];
    const insertedOrders = [];

    supabase.from = (table) => {
      if (table === 'menu') {
        return {
          select() { return this; },
          in() { return this; },
          async eq() {
            return {
              data: [
                { id_menu: 1, nama_menu: 'Ayam Geprek Cabe Merah + Nasi + Mie', harga: 11000, kategori: 'Paket Geprek', tersedia: true },
                { id_menu: 8, nama_menu: 'Es Teh', harga: 3000, kategori: 'MINUMAN', tersedia: true },
              ],
              error: null,
            };
          },
        };
      }

      if (table === 'pesanan') {
        return {
          insert(rows) {
            insertedOrders.push(...rows);
            return {
              select() {
                return {
                  async single() {
                    return {
                      data: {
                        id_pesanan: 42,
                        nama_pelanggan: rows[0].nama_pelanggan,
                        total_harga: rows[0].total_harga,
                        status: 'Menunggu',
                      },
                      error: null,
                    };
                  },
                };
              },
            };
          },
        };
      }

      if (table === 'detail_pesanan') {
        return {
          async insert(rows) {
            insertedDetails.push(...rows);
            return { error: null };
          },
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    };

    const req = {
      body: {
        nama_pelanggan: 'Budi',
        items: [
          { id_menu: 1, jumlah: 2, level_pedas: 'Level 1 (Sedikit)' },
          { id_menu: 1, jumlah: 1, level_pedas: 'Level 3 (Banyak)' },
          { id_menu: 8, jumlah: 2, level_pedas: null },
        ],
      },
    };
    const res = createMockRes();

    await createPesanan(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(insertedOrders[0].total_harga, 39000);
    assert.equal(insertedDetails.length, 3);
    assert.equal(insertedDetails[0].level_pedas, 'Level 1 (Sedikit)');
    assert.equal(insertedDetails[0].subtotal, 22000);
    assert.equal(insertedDetails[1].level_pedas, 'Level 3 (Banyak)');
    assert.equal(insertedDetails[1].subtotal, 11000);
    assert.equal(insertedDetails[2].level_pedas, null);
    assert.equal(insertedDetails[2].subtotal, 6000);
  });

  it('defaults omitted level_pedas to Level 1 (Sedikit) for Paket Geprek legacy payloads', async () => {
    const insertedDetails = [];

    supabase.from = (table) => {
      if (table === 'menu') {
        return {
          select() { return this; },
          in() { return this; },
          async eq() {
            return {
              data: [{ id_menu: 3, nama_menu: 'Ayam Geprek Daun Jeruk', harga: 14000, kategori: 'Paket Geprek', tersedia: true }],
              error: null,
            };
          },
        };
      }
      if (table === 'pesanan') {
        return {
          insert(rows) {
            return {
              select() {
                return {
                  async single() {
                    return { data: { id_pesanan: 7, nama_pelanggan: rows[0].nama_pelanggan, total_harga: rows[0].total_harga }, error: null };
                  },
                };
              },
            };
          },
        };
      }
      if (table === 'detail_pesanan') {
        return {
          async insert(rows) {
            insertedDetails.push(...rows);
            return { error: null };
          },
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    };

    const res = createMockRes();
    await createPesanan({ body: { nama_pelanggan: 'Siti', items: [{ id_menu: 3, jumlah: 1 }] } }, res);

    assert.equal(res.statusCode, 201);
    assert.equal(insertedDetails[0].level_pedas, 'Level 1 (Sedikit)');
  });

  it('rejects unrecognized level_pedas values with 400 without inserting order', async () => {
    let orderInserted = false;

    supabase.from = (table) => {
      if (table === 'menu') {
        return {
          select() { return this; },
          in() { return this; },
          async eq() {
            return {
              data: [{ id_menu: 1, nama_menu: 'Ayam Geprek Cabe Merah + Nasi + Mie', harga: 11000, kategori: 'Paket Geprek', tersedia: true }],
              error: null,
            };
          },
        };
      }
      if (table === 'pesanan') {
        orderInserted = true;
      }
      return {};
    };

    const res = createMockRes();
    await createPesanan(
      { body: { nama_pelanggan: 'Andi', items: [{ id_menu: 1, jumlah: 1, level_pedas: 'Level 99' }] } },
      res
    );

    assert.equal(res.statusCode, 400);
    assert.equal(orderInserted, false);
    assert.match(res.body.message, /tidak valid/i);
  });

  it('includes level_pedas in getAllPesanan response for admin dashboard', async () => {
    supabase.from = (table) => {
      if (table === 'pesanan') {
        return {
          select() { return this; },
          async order() {
            return {
              data: [{ id_pesanan: 1, nama_pelanggan: 'Budi', total_harga: '25000.00', status: 'Menunggu' }],
              error: null,
            };
          },
        };
      }
      if (table === 'detail_pesanan') {
        return {
          select() { return this; },
          async in() {
            return {
              data: [{ id_detail: 10, id_pesanan: 1, id_menu: 3, jumlah: 1, subtotal: 14000, level_pedas: 'Level 2 (Sedang)' }],
              error: null,
            };
          },
        };
      }
      if (table === 'menu') {
        return {
          select() { return this; },
          async in() {
            return {
              data: [{ id_menu: 3, nama_menu: 'Ayam Geprek Daun Jeruk' }],
              error: null,
            };
          },
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    };

    const res = createMockRes();
    await getAllPesanan({}, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body[0].items[0].nama_menu, 'Ayam Geprek Daun Jeruk');
    assert.equal(res.body[0].items[0].level_pedas, 'Level 2 (Sedang)');
  });
});
