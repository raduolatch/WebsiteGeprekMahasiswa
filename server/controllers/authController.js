const db = require('../config/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

function makeToken(user) {
  return jwt.sign(
    { id_user: user.id_user, nama: user.nama, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );
}

async function register(req, res) {
  try {
    const { nama, email, password } = req.body;
    if (!nama || !email || !password) {
      return res.status(400).json({ message: 'Nama, email, dan password wajib diisi.' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ message: 'Password minimal 8 karakter.' });
    }

    const exists = await db.query('SELECT id_user FROM users WHERE LOWER(email) = LOWER($1)', [email]);
    if (exists.rows.length) return res.status(409).json({ message: 'Email sudah terdaftar.' });

    const password_hash = await bcrypt.hash(password, 12);
    const result = await db.query(
      `INSERT INTO users (nama, email, password_hash, role)
       VALUES ($1, LOWER($2), $3, 'user')
       RETURNING id_user, nama, email, role`,
      [nama.trim(), email.trim(), password_hash]
    );
    const user = result.rows[0];
    res.status(201).json({ message: 'Registrasi berhasil.', user, token: makeToken(user) });
  } catch (error) {
    console.error('register:', error.message);
    res.status(500).json({ message: 'Registrasi gagal.' });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email dan password wajib diisi.' });

    const result = await db.query(
      `SELECT id_user, nama, email, password_hash, role
       FROM users WHERE LOWER(email) = LOWER($1)`,
      [email.trim()]
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ message: 'Email atau password salah.' });
    }

    const safeUser = { id_user: user.id_user, nama: user.nama, email: user.email, role: user.role };
    res.json({ message: 'Login berhasil.', user: safeUser, token: makeToken(safeUser) });
  } catch (error) {
    console.error('login:', error.message);
    res.status(500).json({ message: 'Login gagal.' });
  }
}

module.exports = { register, login };
