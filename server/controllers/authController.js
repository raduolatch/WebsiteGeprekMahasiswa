const supabase = require('../config/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

// % dan _ adalah wildcard pada ilike, jadi harus di-escape agar email dicocokkan persis.
const exactEmail = (email) => String(email).trim().toLowerCase().replace(/[\\%_]/g, '\\$&');

function sameSecret(a, b) {
  const hash = (v) => crypto.createHash('sha256').update(String(v)).digest();
  return crypto.timingSafeEqual(hash(a), hash(b));
}

// Tabel admin_geprek bisa diakses dengan publishable key, jadi password dicampur dulu
// dengan rahasia server. Hash yang bocor tidak bisa ditebak tanpa rahasia itu, dan
// baris yang disisipkan langsung ke Supabase tidak bisa dipakai login.
const pepper = (email, password) => crypto
  .createHmac('sha256', process.env.ADMIN_PASSWORD_PEPPER)
  .update(JSON.stringify([email, String(password)]))
  .digest('base64');

function missingConfig(res, names) {
  const name = names.find((key) => !process.env[key]);
  if (name) res.status(500).json({ message: `${name} belum diisi di server/.env.` });
  return Boolean(name);
}

async function findByEmail(table, columns, email) {
  const { data, error } = await supabase.from(table).select(columns).ilike('email', exactEmail(email));
  if (error) throw error;
  return data && data[0];
}

// Admin baru: tabel admin_geprek.
async function findNewAdmin(email, password) {
  try {
    const row = await findByEmail('admin_geprek', 'id, nama, email, password_hash', email);
    if (!row || !(await bcrypt.compare(pepper(row.email, password), row.password_hash))) return null;
    return { id_user: row.id, nama: row.nama, email: row.email, role: 'admin' };
  } catch (error) {
    // Admin lama tetap harus bisa login walaupun tabel baru belum dibuat.
    console.error('login admin_geprek:', error.message);
    return null;
  }
}

// Akun lama: tabel users, hanya dibaca.
async function findOldUser(email, password) {
  const row = await findByEmail('users', 'id_user, nama, email, password_hash, role', email);
  if (!row || !(await bcrypt.compare(String(password), row.password_hash || ''))) return null;
  return { id_user: row.id_user, nama: row.nama, email: row.email, role: row.role };
}

function fail(res, label, error, fallback) {
  console.error(`${label}:`, error.message);
  if (error.code === '23505') return res.status(409).json({ message: 'Email sudah terdaftar.' });
  if (['42501', '42P01', 'PGRST205'].includes(error.code)) {
    return res.status(500).json({ message: 'Tabel belum bisa diakses. Cek SQL dan izin tabel di Supabase.' });
  }
  return res.status(500).json({ message: fallback });
}

function makeToken(user) {
  return jwt.sign(
    { id_user: user.id_user, nama: user.nama, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );
}

async function register(req, res) {
  try {
    const { nama, email, password, kode_admin } = req.body || {};
    if (missingConfig(res, ['JWT_SECRET', 'ADMIN_REGISTER_CODE', 'ADMIN_PASSWORD_PEPPER'])) return;
    if (!nama || !email || !password) {
      return res.status(400).json({ message: 'Nama, email, dan password wajib diisi.' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ message: 'Password minimal 8 karakter.' });
    }

    if (!kode_admin || !sameSecret(kode_admin, process.env.ADMIN_REGISTER_CODE)) {
      return res.status(403).json({ message: 'Kode registrasi admin salah.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const password_hash = await bcrypt.hash(pepper(cleanEmail, password), 12);
    const { data: row, error: insertError } = await supabase
      .from('admin_geprek')
      .insert([{ nama: String(nama).trim(), email: cleanEmail, password_hash }])
      .select('id, nama, email')
      .single();

    if (insertError) throw insertError;
    const user = { id_user: row.id, nama: row.nama, email: row.email, role: 'admin' };
    res.status(201).json({ message: 'Registrasi admin berhasil.', user, token: makeToken(user) });
  } catch (error) {
    fail(res, 'register', error, 'Registrasi gagal.');
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body || {};
    if (missingConfig(res, ['JWT_SECRET'])) return;
    if (!email || !password) return res.status(400).json({ message: 'Email dan password wajib diisi.' });

    const cleanEmail = String(email).trim().toLowerCase();
    const user = (process.env.ADMIN_PASSWORD_PEPPER && await findNewAdmin(cleanEmail, password))
      || await findOldUser(cleanEmail, password);
    if (!user) return res.status(401).json({ message: 'Email atau password salah.' });

    res.json({ message: 'Login berhasil.', user, token: makeToken(user) });
  } catch (error) {
    fail(res, 'login', error, 'Login gagal.');
  }
}

module.exports = { register, login };
