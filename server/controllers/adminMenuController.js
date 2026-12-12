const supabase = require('../config/database');

const getMenus = async (_req, res) => {
  try {
    const { data, error } = await supabase
      .from('menu')
      .select('*')
      .order('id_menu', { ascending: true });

    if (error) throw error;
    res.json(data || []);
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

    const { data, error } = await supabase
      .from('menu')
      .insert([{
        nama_menu: nama_menu.trim(),
        harga: Number(harga),
        tersedia: Boolean(tersedia),
        deskripsi,
        kategori,
        gambar,
      }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ message: 'Menu berhasil ditambahkan.', data });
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

    const { data, error } = await supabase
      .from('menu')
      .update({
        nama_menu: nama_menu.trim(),
        harga: Number(harga),
        tersedia: Boolean(tersedia),
        deskripsi,
        kategori,
        gambar,
      })
      .eq('id_menu', id)
      .select();

    if (error) throw error;
    if (!data || !data.length) return res.status(404).json({ message: 'Menu tidak ditemukan.' });
    res.json({ message: 'Menu berhasil diperbarui.', data: data[0] });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ message: 'Gagal memperbarui menu.' });
  }
};

const deleteMenu = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('menu')
      .delete()
      .eq('id_menu', req.params.id)
      .select('id_menu');

    if (error) throw error;
    if (!data || !data.length) return res.status(404).json({ message: 'Menu tidak ditemukan.' });
    res.json({ message: 'Menu berhasil dihapus.' });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ message: 'Gagal menghapus menu. Menu mungkin sudah digunakan dalam pesanan.' });
  }
};

module.exports = { getMenus, createMenu, updateMenu, deleteMenu };
