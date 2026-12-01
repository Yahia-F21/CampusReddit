import { Router } from 'express';
import { getMyVote, voteOnPost } from '../controllers/voteController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.put('/posts/:id/vote', requireAuth, voteOnPost);
router.get('/posts/:id/vote', requireAuth, getMyVote);

export default router;
