const router = require('express').Router();
const { register, login } = require('../controllers/authController');
const { authenticateToken } = require('../middleware/authMiddleware');

router.post('/register', register);
router.post('/login', login);
router.get('/me', authenticateToken, (req, res) => res.json({ user: req.user }));

module.exports = router;
