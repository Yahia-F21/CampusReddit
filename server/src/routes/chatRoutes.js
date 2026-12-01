import { Router } from 'express';
import {
  getConversations,
  listMessages,
  postMessage,
  startConversation,
} from '../controllers/chatController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/conversations', getConversations);
router.post('/conversations', startConversation);
router.get('/conversations/:id/messages', listMessages);
router.post('/conversations/:id/messages', postMessage);

export default router;
