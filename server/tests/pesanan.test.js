const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const db = require('../config/database');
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
  const originalConnect = db.connect.bind(db);
  const originalQuery = db.query.bind(db);

  afterEach(() => {
    db.connect = originalConnect;
    db.query = originalQuery;
  });

  it('saves level_pedas per item, supports same menu with different spice levels, and nulls non-Paket items', async () => {
    const insertedDetails = [];
    const insertedOrders = [];

    db.connect = async () => ({
      async query(sql, params = []) {
        if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') {
          return { rows: [] };
        }
        if (sql.includes('FROM menu')) {
          const menuId = Number(params[0]);
          if (menuId === 1) {
            return {
              rows: [{ id_menu: 1, nama_menu: 'Ayam Geprek Cabe Merah + Nasi + Mie', harga: 11000, kategori: 'Paket Geprek' }],
            };
          }
          if (menuId === 8) {
            return {
              rows: [{ id_menu: 8, nama_menu: 'Es Teh', harga: 3000, kategori: 'MINUMAN' }],
            };
          }
          return { rows: [] };
        }
        if (sql.includes('INSERT INTO pesanan')) {
          insertedOrders.push({ nama_pelanggan: params[0], total_harga: params[1] });
          return { rows: [{ id_pesanan: 42, nama_pelanggan: params[0], total_harga: params[1], status: 'Menunggu' }] };
        }
        if (sql.includes('INSERT INTO detail_pesanan')) {
          insertedDetails.push({
            id_pesanan: params[0],
            id_menu: params[1],
            jumlah: params[2],
            subtotal: params[3],
            level_pedas: params[4],
          });
          return { rows: [] };
        }
        return { rows: [] };
      },
      release() {},
    });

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

    db.connect = async () => ({
      async query(sql, params = []) {
        if (sql.includes('FROM menu')) {
          return {
            rows: [{ id_menu: 3, nama_menu: 'Ayam Geprek Daun Jeruk', harga: 14000, kategori: 'Paket Geprek' }],
          };
        }
        if (sql.includes('INSERT INTO pesanan')) {
          return { rows: [{ id_pesanan: 7, nama_pelanggan: params[0], total_harga: params[1] }] };
        }
        if (sql.includes('INSERT INTO detail_pesanan')) {
          insertedDetails.push({ level_pedas: params[4] });
        }
        return { rows: [] };
      },
      release() {},
    });

    const res = createMockRes();
    await createPesanan({ body: { nama_pelanggan: 'Siti', items: [{ id_menu: 3, jumlah: 1 }] } }, res);

    assert.equal(res.statusCode, 201);
    assert.equal(insertedDetails[0].level_pedas, 'Level 1 (Sedikit)');
  });

  it('rejects unrecognized level_pedas values with 400', async () => {
    db.connect = async () => ({
      async query(sql) {
        if (sql.includes('FROM menu')) {
          return {
            rows: [{ id_menu: 1, nama_menu: 'Ayam Geprek Cabe Merah + Nasi + Mie', harga: 11000, kategori: 'Paket Geprek' }],
          };
        }
        return { rows: [] };
      },
      release() {},
    });

    const res = createMockRes();
    await createPesanan(
      { body: { nama_pelanggan: 'Andi', items: [{ id_menu: 1, jumlah: 1, level_pedas: 'Level 99' }] } },
      res
    );

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /tidak valid/i);
  });

  it('includes level_pedas in getAllPesanan query for admin dashboard', async () => {
    let capturedSql = '';
    db.query = async (sql) => {
      capturedSql = sql;
      return {
        rows: [
          {
            id_pesanan: 1,
            nama_pelanggan: 'Budi',
            total_harga: '25000.00',
            status: 'Menunggu',
            items: [
              { nama_menu: 'Ayam Geprek Daun Jeruk', jumlah: 1, subtotal: 14000, level_pedas: 'Level 2 (Sedang)' },
            ],
          },
        ],
      };
    };

    const res = createMockRes();
    await getAllPesanan({}, res);

    assert.equal(res.statusCode, 200);
    assert.match(capturedSql, /d\.level_pedas/);
    assert.equal(res.body[0].items[0].level_pedas, 'Level 2 (Sedang)');
  });
});
