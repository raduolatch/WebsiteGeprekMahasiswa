const router = require('express').Router();
const { postChatbot } = require('../controllers/chatbotController');

router.post('/', postChatbot);

module.exports = router;
