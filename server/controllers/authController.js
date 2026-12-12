const supabase = require('../config/database');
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

    const cleanEmail = email.trim().toLowerCase();
    const { data: existingUsers, error: checkError } = await supabase
      .from('users')
      .select('id_user')
      .ilike('email', cleanEmail);

    if (checkError) throw checkError;
    if (existingUsers && existingUsers.length) {
      return res.status(409).json({ message: 'Email sudah terdaftar.' });
    }

    const password_hash = await bcrypt.hash(password, 12);
    const { data: user, error: insertError } = await supabase
      .from('users')
      .insert([{
        nama: nama.trim(),
        email: cleanEmail,
        password_hash,
        role: 'user',
      }])
      .select('id_user, nama, email, role')
      .single();

    if (insertError) throw insertError;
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

    const { data: users, error } = await supabase
      .from('users')
      .select('id_user, nama, email, password_hash, role')
      .ilike('email', email.trim());

    if (error) throw error;
    const user = users && users[0];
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
