const { Router } = require('express');
const {
  addPostComment,
  editComment,
  listPostComments,
  removeComment,
} = require('../controllers/commentController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = Router();

router.get('/posts/:id/comments', listPostComments);
router.post('/posts/:id/comments', requireAuth, addPostComment);
router.patch('/comments/:id', requireAuth, editComment);
router.delete('/comments/:id', requireAuth, removeComment);

module.exports = router;
