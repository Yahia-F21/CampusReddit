import { castVote, getUserVoteForPost } from '../services/voteService.js';

/**
 * PUT /api/posts/:id/vote
 * Body: { value: 1 | -1 | 0 }
 */
export async function voteOnPost(req, res, next) {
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
export async function getMyVote(req, res, next) {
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
