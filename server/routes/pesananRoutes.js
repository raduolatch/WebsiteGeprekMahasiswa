const router = require('express').Router();
const { getPesananById, createPesanan } = require('../controllers/pesananController');

// Pembuatan pesanan untuk pelanggan. Pengelolaan admin berada di /api/admin.
router.get('/:id', getPesananById);
router.post('/', createPesanan);

module.exports = router;
