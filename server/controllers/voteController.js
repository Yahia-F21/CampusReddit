const { castVote, getUserVoteForPost } = require('../services/voteService');

/**
 * PUT /api/posts/:id/vote
 * Body: { value: 1 | -1 | 0 }
 */
async function voteOnPost(req, res, next) {
  try {
    const { value } = req.body ?? {};
    const result = await castVote({
      postId: req.params.id,
      userId: req.user.id,
      value,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/posts/:id/vote
 * Returns the logged-in user's vote (1, -1, or 0) for a post.
 */
async function getMyVote(req, res, next) {
  try {
    const result = await getUserVoteForPost({
      postId: req.params.id,
      userId: req.user.id,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  voteOnPost,
  getMyVote,
};
