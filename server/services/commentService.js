const Comment = require('../models/Comment');
const Post = require('../models/Post');
const { AppError } = require('../utils/AppError');
const { assertValidObjectId, parseRequiredText } = require('../utils/validation');

/**
 * Convert flat chronological comments into a nested tree in O(N) time.
 */
function buildCommentTree(flatComments) {
  const nodeById = new Map();
  const roots = [];

  for (const comment of flatComments) {
    nodeById.set(String(comment._id), { ...comment, replies: [] });
  }

  for (const comment of flatComments) {
    const node = nodeById.get(String(comment._id));
    const parentId = comment.parentCommentId ? String(comment.parentCommentId) : null;

    if (parentId && nodeById.has(parentId)) {
      nodeById.get(parentId).replies.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

function redactIfRemoved(comment) {
  if (!comment.removedAt) return comment;
  return {
    _id: comment._id,
    postId: comment.postId,
    parentCommentId: comment.parentCommentId,
    authorId: null,
    content: '[removed by moderator]',
    isEdited: false,
    removedAt: comment.removedAt,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
  };
}

/**
 * GET /api/posts/:id/comments
 * Fetch all comments for a post and return them as a nested tree plus totalCount.
 */
async function getCommentsByPost(postId) {
  assertValidObjectId(postId, 'post ID');

  const postExists = await Post.exists({ _id: postId, removedAt: null });
  if (!postExists) {
    throw new AppError('Post not found', 404);
  }

  const flatComments = await Comment.find({ postId })
    .sort({ createdAt: 1, _id: 1 })
    .populate('authorId', 'username avatar')
    .lean();

  const sanitized = flatComments.map(redactIfRemoved);

  return {
    postId: String(postId),
    totalCount: sanitized.length,
    comments: buildCommentTree(sanitized),
  };
}

/**
 * POST /api/posts/:id/comments
 * Create a top-level comment or a nested reply; validates parent belongs to the same post.
 */
async function createComment({ postId, userId, content, parentCommentId = null }) {
  assertValidObjectId(postId, 'post ID');
  assertValidObjectId(userId, 'user ID');
  const trimmedContent = parseRequiredText(content, 'Comment content', 5000);

  const postExists = await Post.exists({ _id: postId, removedAt: null });
  if (!postExists) {
    throw new AppError('Post not found', 404);
  }

  let normalizedParentId = null;
  if (parentCommentId !== null && parentCommentId !== undefined && parentCommentId !== '') {
    assertValidObjectId(parentCommentId, 'parent comment ID');
    const parent = await Comment.findById(parentCommentId).lean();
    if (!parent) {
      throw new AppError('Parent comment not found', 404);
    }
    if (String(parent.postId) !== String(postId)) {
      throw new AppError('Parent comment does not belong to this post', 400);
    }
    if (parent.removedAt) {
      throw new AppError('Cannot reply to a removed comment', 400);
    }
    normalizedParentId = parent._id;
  }

  const created = await Comment.create({
    authorId: userId,
    postId,
    parentCommentId: normalizedParentId,
    content: trimmedContent,
  });

  const populated = await Comment.findById(created._id)
    .populate('authorId', 'username avatar')
    .lean();

  return { ...populated, replies: [] };
}

/**
 * PATCH /api/comments/:id
 * Edit an owned comment and mark isEdited = true.
 */
async function updateComment({ commentId, userId, content }) {
  assertValidObjectId(commentId, 'comment ID');
  assertValidObjectId(userId, 'user ID');
  const trimmedContent = parseRequiredText(content, 'Comment content', 5000);

  const comment = await Comment.findById(commentId);
  if (!comment || comment.removedAt) {
    throw new AppError('Comment not found', 404);
  }

  if (String(comment.authorId) !== String(userId)) {
    throw new AppError('You can only edit your own comments', 403);
  }

  comment.content = trimmedContent;
  comment.isEdited = true;
  await comment.save();

  return Comment.findById(comment._id).populate('authorId', 'username avatar').lean();
}

/**
 * Shared subtree cascade deletion helper (BFS over parentCommentId).
 */
async function deleteCommentSubtree(commentId, session = null) {
  assertValidObjectId(commentId, 'comment ID');

  const idsToDelete = [commentId];
  let frontier = [commentId];

  while (frontier.length > 0) {
    const query = Comment.find({ parentCommentId: { $in: frontier } }).select('_id');
    if (session) {
      query.session(session);
    }
    const children = await query.lean();

    if (children.length === 0) {
      break;
    }

    frontier = children.map((child) => child._id);
    idsToDelete.push(...frontier);
  }

  const options = session ? { session } : {};
  const result = await Comment.deleteMany({ _id: { $in: idsToDelete } }, options);
  return {
    deletedCount: result.deletedCount,
    deletedIds: idsToDelete.map(String),
  };
}

/**
 * DELETE /api/comments/:id
 * Delete an owned comment and all nested replies underneath it.
 */
async function deleteOwnedComment({ commentId, userId }) {
  assertValidObjectId(commentId, 'comment ID');
  assertValidObjectId(userId, 'user ID');

  const comment = await Comment.findById(commentId).lean();
  if (!comment || comment.removedAt) {
    throw new AppError('Comment not found', 404);
  }

  if (String(comment.authorId) !== String(userId)) {
    throw new AppError('You can only delete your own comments', 403);
  }

  const deletion = await deleteCommentSubtree(comment._id);
  return {
    message: 'Comment deleted',
    ...deletion,
  };
}

/**
 * Shared cleanup helper when deleting an entire post.
 */
async function deleteCommentsByPostId(postId, session = null) {
  assertValidObjectId(postId, 'post ID');
  const options = session ? { session } : {};
  return Comment.deleteMany({ postId }, options);
}

module.exports = {
  buildCommentTree,
  getCommentsByPost,
  createComment,
  updateComment,
  deleteCommentSubtree,
  deleteOwnedComment,
  deleteCommentsByPostId,
};
