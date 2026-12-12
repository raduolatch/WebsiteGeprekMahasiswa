const express = require('express');
const router = express.Router();
const supabase = require('../config/database');

// GET semua menu
router.get('/', async (_req, res) => {
  try {
    const { data, error } = await supabase
      .from('menu')
      .select('*')
      .order('id_menu', { ascending: true });

    if (error) throw error;
    res.json(data || []);
  } catch (error) {
    console.error('GET /api/menu:', error.message);
    res.status(500).json({
      message: 'Gagal mengambil data menu',
    });
  }
});

module.exports = router;
