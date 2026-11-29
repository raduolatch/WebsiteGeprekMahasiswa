const router = require('express').Router();
const { authenticateToken, requireAdmin } = require('../middleware/authMiddleware');
const { getMenus, createMenu, updateMenu, deleteMenu } = require('../controllers/adminMenuController');
const { getAllPesanan, updatePesanan } = require('../controllers/pesananController');

router.use(authenticateToken, requireAdmin);
router.get('/menu', getMenus);
router.post('/menu', createMenu);
router.put('/menu/:id', updateMenu);
router.delete('/menu/:id', deleteMenu);
router.get('/pesanan', async (req, res, next) => getAllPesanan(req, res, next));
router.patch('/pesanan/:id/status', updatePesanan);

module.exports = router;
