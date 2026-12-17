const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const supabase = require('../config/database');
const { register, login } = require('../controllers/authController');

let rows; // tabel baru admin_geprek
let users; // tabel lama, hanya boleh dibaca
beforeEach(() => {
  process.env.JWT_SECRET = 'rahasia-tes';
  process.env.ADMIN_REGISTER_CODE = 'kode-tes';
  process.env.ADMIN_PASSWORD_PEPPER = 'pepper-tes';
  rows = [];
  users = [];
  supabase.from = (table) => ({
    select: () => ({ ilike: async () => ({ data: table === 'users' ? users : rows, error: null }) }),
    insert: ([row]) => {
      assert.equal(table, 'admin_geprek');
      rows.push({ id: 1, ...row });
      return { select: () => ({ single: async () => ({ data: rows[0], error: null }) }) };
    },
  });
});

async function call(handler, body) {
  const res = { statusCode: 200, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  await handler({ body }, res);
  return res;
}

const akun = { nama: 'Admin', email: 'Admin@Contoh.com', password: 'password123', kode_admin: 'kode-tes' };

describe('Auth admin', () => {
  it('register menyimpan admin lalu bisa login', async () => {
    const reg = await call(register, akun);
    assert.equal(reg.statusCode, 201);
    assert.equal(await bcrypt.compare('password123', rows[0].password_hash), false);
    const res = await call(login, { email: akun.email, password: akun.password });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.user.role, 'admin');
    assert.equal(res.body.user.password_hash, undefined);
  });

  it('menolak kode admin yang salah', async () => {
    const res = await call(register, { ...akun, kode_admin: 'salah' });
    assert.equal(res.statusCode, 403);
    assert.equal(rows.length, 0);
  });

  it('tidak menyimpan akun jika JWT_SECRET kosong', async () => {
    delete process.env.JWT_SECRET;
    const res = await call(register, akun);
    assert.equal(res.statusCode, 500);
    assert.equal(rows.length, 0);
  });

  it('menolak password salah', async () => {
    await call(register, akun);
    const res = await call(login, { email: akun.email, password: 'keliru123' });
    assert.equal(res.statusCode, 401);
  });

  it('admin lama di tabel users tetap bisa login', async () => {
    users.push({ id_user: 7, nama: 'Lama', email: 'lama@contoh.com', role: 'admin', password_hash: await bcrypt.hash('passlama1', 4) });
    const res = await call(login, { email: 'lama@contoh.com', password: 'passlama1' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.user.role, 'admin');
  });

  it('baris yang disisipkan langsung ke Supabase tidak bisa login', async () => {
    rows.push({ id: 9, nama: 'Palsu', email: 'palsu@contoh.com', password_hash: await bcrypt.hash('password123', 4) });
    const res = await call(login, { email: 'palsu@contoh.com', password: 'password123' });
    assert.equal(res.statusCode, 401);
  });
});
