const { Router } = require('express');
const {
  createPost,
  deletePost,
  getPost,
  listPosts,
  summarizePost,
  updatePost,
} = require('../controllers/postController');
const { optionalAuth, requireAuth } = require('../middleware/authMiddleware');

const router = Router();

router.get('/posts', optionalAuth, listPosts);
router.post('/posts', requireAuth, createPost);
router.get('/posts/:id', optionalAuth, getPost);
router.patch('/posts/:id', requireAuth, updatePost);
router.delete('/posts/:id', requireAuth, deletePost);
router.post('/posts/:id/summarize', requireAuth, summarizePost);

module.exports = router;
