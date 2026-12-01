import { Router } from 'express';
import {
  getConversations,
  listMessages,
  postMessage,
  startConversation,
} from '../controllers/chatController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/conversations', requireAuth, getConversations);
router.post('/conversations', requireAuth, startConversation);
router.get('/conversations/:id/messages', requireAuth, listMessages);
router.post('/conversations/:id/messages', requireAuth, postMessage);

export default router;
