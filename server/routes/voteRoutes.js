const { Router } = require('express');
const { getMyVote, voteOnPost } = require('../controllers/voteController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = Router();

router.put('/posts/:id/vote', requireAuth, voteOnPost);
router.get('/posts/:id/vote', requireAuth, getMyVote);

module.exports = router;
