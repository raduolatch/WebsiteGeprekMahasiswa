const db = require('../config/database');

const getMenus = async (_req, res) => {
  try {
    const result = await db.query('SELECT * FROM menu ORDER BY id_menu');
    res.json(result.rows);
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ message: 'Gagal mengambil menu.' });
  }
};

const createMenu = async (req, res) => {
  try {
    const { nama_menu, harga, tersedia = true, deskripsi = '', kategori = '', gambar = '' } = req.body;
    if (!nama_menu || !Number.isFinite(Number(harga)) || Number(harga) < 0) {
      return res.status(400).json({ message: 'Nama menu dan harga yang valid wajib diisi.' });
    }
    const result = await db.query(
      `INSERT INTO menu (nama_menu, harga, tersedia, deskripsi, kategori, gambar)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [nama_menu.trim(), Number(harga), Boolean(tersedia), deskripsi, kategori, gambar]
    );
    res.status(201).json({ message: 'Menu berhasil ditambahkan.', data: result.rows[0] });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ message: 'Gagal menambahkan menu. Periksa migrasi database.' });
  }
};

const updateMenu = async (req, res) => {
  try {
    const { id } = req.params;
    const { nama_menu, harga, tersedia, deskripsi = '', kategori = '', gambar = '' } = req.body;
    if (!nama_menu || !Number.isFinite(Number(harga)) || Number(harga) < 0) {
      return res.status(400).json({ message: 'Nama menu dan harga yang valid wajib diisi.' });
    }
    const result = await db.query(
      `UPDATE menu SET nama_menu=$1, harga=$2, tersedia=$3,
       deskripsi=$4, kategori=$5, gambar=$6
       WHERE id_menu=$7 RETURNING *`,
      [nama_menu.trim(), Number(harga), Boolean(tersedia), deskripsi, kategori, gambar, id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Menu tidak ditemukan.' });
    res.json({ message: 'Menu berhasil diperbarui.', data: result.rows[0] });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ message: 'Gagal memperbarui menu.' });
  }
};

const deleteMenu = async (req, res) => {
  try {
    const result = await db.query('DELETE FROM menu WHERE id_menu=$1 RETURNING id_menu', [req.params.id]);
    if (!result.rows.length) return res.status(404).json({ message: 'Menu tidak ditemukan.' });
    res.json({ message: 'Menu berhasil dihapus.' });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ message: 'Gagal menghapus menu. Menu mungkin sudah digunakan dalam pesanan.' });
  }
};

module.exports = { getMenus, createMenu, updateMenu, deleteMenu };
