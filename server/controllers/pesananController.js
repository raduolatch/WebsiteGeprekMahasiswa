const supabase = require('../config/database');

const SPICE_LEVEL_OPTIONS = [
  'Level 1 (Sedikit)',
  'Level 2 (Sedang)',
  'Level 3 (Banyak)',
];
const DEFAULT_SPICE_LEVEL = SPICE_LEVEL_OPTIONS[0];

function resolveItemSpiceLevel(kategori, rawLevel) {
  const isPaketGeprek = String(kategori || '').trim().toLowerCase() === 'paket geprek';
  if (!isPaketGeprek) return null;

  if (rawLevel === undefined || rawLevel === null || String(rawLevel).trim() === '') {
    return DEFAULT_SPICE_LEVEL;
  }

  const trimmed = String(rawLevel).trim();
  if (!SPICE_LEVEL_OPTIONS.includes(trimmed)) {
    const error = new Error(`Level pedas "${trimmed}" tidak valid. Pilihan: ${SPICE_LEVEL_OPTIONS.join(', ')}`);
    error.isValidationError = true;
    throw error;
  }

  return trimmed;
}

async function attachOrderItems(orders) {
  if (!orders || !orders.length) return [];

  const orderIds = orders.map((order) => order.id_pesanan);
  const { data: details, error: detailsError } = await supabase
    .from('detail_pesanan')
    .select('id_detail, id_pesanan, id_menu, jumlah, subtotal, level_pedas')
    .in('id_pesanan', orderIds);

  if (detailsError) throw detailsError;

  const menuIds = [...new Set((details || []).map((d) => d.id_menu).filter((id) => id !== null && id !== undefined))];
  const menuNameMap = new Map();

  if (menuIds.length) {
    const { data: menus, error: menuError } = await supabase
      .from('menu')
      .select('id_menu, nama_menu')
      .in('id_menu', menuIds);

    if (menuError) throw menuError;
    for (const m of menus || []) {
      menuNameMap.set(m.id_menu, m.nama_menu);
    }
  }

  const detailsByOrder = new Map();
  for (const d of details || []) {
    const list = detailsByOrder.get(d.id_pesanan) || [];
    list.push({
      nama_menu: menuNameMap.get(d.id_menu) || null,
      jumlah: d.jumlah,
      subtotal: d.subtotal,
      level_pedas: d.level_pedas ?? null,
    });
    detailsByOrder.set(d.id_pesanan, list);
  }

  return orders.map((order) => ({
    ...order,
    items: detailsByOrder.get(order.id_pesanan) || [],
  }));
}

// 1. Mengambil semua pesanan
const getAllPesanan = async (_req, res) => {
  try {
    const { data: orders, error } = await supabase
      .from('pesanan')
      .select('*')
      .order('id_pesanan', { ascending: false });

    if (error) throw error;
    const enriched = await attachOrderItems(orders || []);
    res.json(enriched);
  } catch (error) {
    console.error('getAllPesanan:', error.message);
    res.status(500).json({
      message: 'Gagal mengambil pesanan',
    });
  }
};

// 2. Mengambil satu pesanan berdasarkan ID
const getPesananById = async (req, res) => {
  try {
    const { id } = req.params;
    const { data: orders, error } = await supabase
      .from('pesanan')
      .select('*')
      .eq('id_pesanan', id);

    if (error) throw error;
    if (!orders || orders.length === 0) {
      return res.status(404).json({
        message: 'Pesanan tidak ditemukan',
      });
    }

    const enriched = await attachOrderItems(orders);
    res.json(enriched[0]);
  } catch (error) {
    console.error('getPesananById:', error.message);
    res.status(500).json({
      message: 'Gagal mengambil detail pesanan',
    });
  }
};

// 3. Membuat pesanan baru
const createPesanan = async (req, res) => {
  let createdOrderId = null;

  try {
    const { nama_pelanggan, items } = req.body;

    if (!nama_pelanggan || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: 'Nama pelanggan dan item pesanan wajib diisi',
      });
    }

    // Validasi item
    for (const item of items) {
      if (
        !Number.isInteger(Number(item.id_menu)) ||
        !Number.isInteger(Number(item.jumlah)) ||
        Number(item.jumlah) <= 0
      ) {
        return res.status(400).json({
          message: 'ID menu dan jumlah pesanan tidak valid',
        });
      }
    }

    const requestedMenuIds = [...new Set(items.map((item) => Number(item.id_menu)))];
    const { data: menuRows, error: menuError } = await supabase
      .from('menu')
      .select('id_menu, nama_menu, harga, kategori, tersedia')
      .in('id_menu', requestedMenuIds)
      .eq('tersedia', true);

    if (menuError) throw menuError;

    const menuMap = new Map((menuRows || []).map((row) => [Number(row.id_menu), row]));

    let totalHarga = 0;
    const detailItems = [];

    for (const item of items) {
      const menu = menuMap.get(Number(item.id_menu));
      if (!menu) {
        throw new Error(`Menu ID ${item.id_menu} tidak tersedia`);
      }

      const subtotal = Number(menu.harga) * Number(item.jumlah);
      const levelPedas = resolveItemSpiceLevel(menu.kategori, item.level_pedas);

      totalHarga += subtotal;

      detailItems.push({
        id_menu: menu.id_menu,
        nama_menu: menu.nama_menu,
        jumlah: Number(item.jumlah),
        subtotal,
        level_pedas: levelPedas,
      });
    }

    const { data: pesanan, error: orderError } = await supabase
      .from('pesanan')
      .insert([{
        nama_pelanggan,
        total_harga: totalHarga,
      }])
      .select()
      .single();

    if (orderError) throw orderError;
    createdOrderId = pesanan.id_pesanan;

    const detailRows = detailItems.map((item) => ({
      id_pesanan: pesanan.id_pesanan,
      id_menu: item.id_menu,
      jumlah: item.jumlah,
      subtotal: item.subtotal,
      level_pedas: item.level_pedas,
    }));

    const { error: detailError } = await supabase
      .from('detail_pesanan')
      .insert(detailRows);

    if (detailError) throw detailError;

    res.status(201).json({
      message: 'Pesanan berhasil dibuat',
      data: {
        ...pesanan,
        items: detailItems,
      },
    });
  } catch (error) {
    if (createdOrderId !== null) {
      try {
        await supabase.from('pesanan').delete().eq('id_pesanan', createdOrderId);
      } catch (rollbackError) {
        console.error('ROLLBACK PESANAN ERROR:', rollbackError.message);
      }
    }

    console.error('ERROR CREATE PESANAN:', error);

    if (error.isValidationError || String(error.message || '').includes('tidak tersedia')) {
      return res.status(400).json({
        message: error.message,
      });
    }

    res.status(500).json({
      message: 'Gagal membuat pesanan',
      detail: error.message,
    });
  }
};

// 4. Mengubah status pesanan
const updatePesanan = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const statusValid = [
      'Menunggu',
      'Diproses',
      'Selesai',
      'Dibatalkan',
    ];

    if (!statusValid.includes(status)) {
      return res.status(400).json({
        message: 'Status pesanan tidak valid',
      });
    }

    const { data, error } = await supabase
      .from('pesanan')
      .update({ status })
      .eq('id_pesanan', id)
      .select();

    if (error) throw error;
    if (!data || data.length === 0) {
      return res.status(404).json({
        message: 'Pesanan tidak ditemukan',
      });
    }

    res.json({
      message: 'Status pesanan berhasil diubah',
      data: data[0],
    });
  } catch (error) {
    console.error('updatePesanan:', error.message);
    res.status(500).json({
      message: 'Gagal mengubah pesanan',
    });
  }
};

// 5. Menghapus pesanan
const deletePesanan = async (req, res) => {
  try {
    const { id } = req.params;

    const { error: detailError } = await supabase
      .from('detail_pesanan')
      .delete()
      .eq('id_pesanan', id);

    if (detailError) throw detailError;

    const { data, error } = await supabase
      .from('pesanan')
      .delete()
      .eq('id_pesanan', id)
      .select();

    if (error) throw error;
    if (!data || data.length === 0) {
      return res.status(404).json({
        message: 'Pesanan tidak ditemukan',
      });
    }

    res.json({
      message: 'Pesanan berhasil dihapus',
    });
  } catch (error) {
    console.error('deletePesanan:', error.message);
    res.status(500).json({
      message: 'Gagal menghapus pesanan',
    });
  }
};

module.exports = {
  getAllPesanan,
  getPesananById,
  createPesanan,
  updatePesanan,
  deletePesanan,
};
