const {
  createComment,
  deleteOwnedComment,
  getCommentsByPost,
  updateComment,
} = require('../services/commentService');

/**
 * GET /api/posts/:id/comments
 */
async function listPostComments(req, res, next) {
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
async function addPostComment(req, res, next) {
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
async function editComment(req, res, next) {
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
async function removeComment(req, res, next) {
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

module.exports = {
  listPostComments,
  addPostComment,
  editComment,
  removeComment,
};
