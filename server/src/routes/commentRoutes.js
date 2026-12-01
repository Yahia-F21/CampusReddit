import { Router } from 'express';
import {
  addPostComment,
  editComment,
  listPostComments,
  removeComment,
} from '../controllers/commentController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/posts/:id/comments', listPostComments);
router.post('/posts/:id/comments', requireAuth, addPostComment);
router.patch('/comments/:id', requireAuth, editComment);
router.delete('/comments/:id', requireAuth, removeComment);

export default router;
