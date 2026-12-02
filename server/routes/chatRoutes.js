const { Router } = require('express');
const {
  getConversations,
  listMessages,
  postMessage,
  startConversation,
} = require('../controllers/chatController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = Router();

router.get('/conversations', requireAuth, getConversations);
router.post('/conversations', requireAuth, startConversation);
router.get('/conversations/:id/messages', requireAuth, listMessages);
router.post('/conversations/:id/messages', requireAuth, postMessage);

module.exports = router;
