import {
  createComment,
  deleteOwnedComment,
  getCommentsByPost,
  updateComment,
} from '../services/commentService.js';

/**
 * GET /api/posts/:id/comments
 */
export async function listPostComments(req, res, next) {
  try {
    const result = await getCommentsByPost(req.params.id);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/posts/:id/comments
 * Body: { content, parentCommentId? }
 */
export async function addPostComment(req, res, next) {
  try {
    const { content, parentCommentId } = req.body ?? {};
    const comment = await createComment({
      postId: req.params.id,
      userId: req.user.id,
      content,
      parentCommentId,
    });
    res.status(201).json({ comment });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/comments/:id
 * Body: { content }
 */
export async function editComment(req, res, next) {
  try {
    const { content } = req.body ?? {};
    const comment = await updateComment({
      commentId: req.params.id,
      userId: req.user.id,
      content,
    });
    res.status(200).json({ comment });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/comments/:id
 */
export async function removeComment(req, res, next) {
  try {
    const result = await deleteOwnedComment({
      commentId: req.params.id,
      userId: req.user.id,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
