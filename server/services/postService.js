const Comment = require('../models/Comment');
const Community = require('../models/Community');
const Membership = require('../models/Membership');
const Post = require('../models/Post');
const { AppError } = require('../utils/AppError');
const { assertValidObjectId, parseRequiredText } = require('../utils/validation');
const { summarizePostContent } = require('./aiService');
const { deleteCommentsByPostId } = require('./commentService');
const { deleteVotesByPostId } = require('./voteService');

const POPULATE_AUTHOR = ['authorId', 'username avatar'];
const POPULATE_COMMUNITY = ['communityId', 'name slug title creatorId'];

function parseOptionalContent(content) {
  if (content === undefined || content === null) {
    return '';
  }
  if (typeof content !== 'string') {
    throw new AppError('Post content must be a string', 400);
  }
  const trimmed = content.trim();
  if (trimmed.length > 10000) {
    throw new AppError('Post content cannot exceed 10000 characters', 400);
  }
  return trimmed;
}

async function attachCommentCounts(posts) {
  if (!posts.length) return posts;

  const postIds = posts.map((post) => post._id);
  const counts = await Comment.aggregate([
    { $match: { postId: { $in: postIds }, removedAt: null } },
    { $group: { _id: '$postId', count: { $sum: 1 } } },
  ]);

  const countMap = new Map(counts.map((entry) => [String(entry._id), entry.count]));
  return posts.map((post) => ({
    ...post,
    commentCount: countMap.get(String(post._id)) || 0,
  }));
}

async function getPopulatedPost(postId) {
  const post = await Post.findOne({ _id: postId, removedAt: null })
    .populate(...POPULATE_AUTHOR)
    .populate(...POPULATE_COMMUNITY)
    .lean();

  if (!post) return null;
  const [enriched] = await attachCommentCounts([post]);
  return enriched;
}

/**
 * Shared paginated feed query used by both global feed and community feeds.
 */
async function listFeedPosts({
  communityId = null,
  sort = 'new',
  page = 1,
  limit = 10,
  joinedOnly = false,
  userId = null,
} = {}) {
  const normalizedSort = sort ?? 'new';
  const parsedPage = Number(page ?? 1);
  const parsedLimit = Number(limit ?? 10);

  if (
    !['new', 'top'].includes(normalizedSort) ||
    !Number.isSafeInteger(parsedPage) ||
    parsedPage < 1 ||
    parsedPage > 100000 ||
    !Number.isSafeInteger(parsedLimit) ||
    parsedLimit < 1 ||
    parsedLimit > 50
  ) {
    throw new AppError('Invalid sort, page or limit', 400);
  }

  const filter = { removedAt: null };

  if (communityId) {
    assertValidObjectId(communityId, 'community ID');
    const communityExists = await Community.exists({ _id: communityId });
    if (!communityExists) {
      throw new AppError('Community not found', 404);
    }
    filter.communityId = communityId;
  } else if (joinedOnly && userId) {
    const memberships = await Membership.find({ userId }).select('communityId').lean();
    if (memberships.length === 0) {
      return {
        items: [],
        total: 0,
        page: parsedPage,
        limit: parsedLimit,
        totalPages: 0,
      };
    }
    filter.communityId = { $in: memberships.map((m) => m.communityId) };
  }

  const order =
    normalizedSort === 'top'
      ? { score: -1, createdAt: -1, _id: -1 }
      : { createdAt: -1, _id: -1 };

  const [rawItems, total] = await Promise.all([
    Post.find(filter)
      .sort(order)
      .skip((parsedPage - 1) * parsedLimit)
      .limit(parsedLimit)
      .populate(...POPULATE_AUTHOR)
      .populate(...POPULATE_COMMUNITY)
      .lean(),
    Post.countDocuments(filter),
  ]);

  const items = await attachCommentCounts(rawItems);

  return {
    items,
    total,
    page: parsedPage,
    limit: parsedLimit,
    totalPages: Math.ceil(total / parsedLimit),
  };
}

/**
 * Create a new post in an existing community.
 */
async function createPost({ communityId, title, content, userId }) {
  assertValidObjectId(communityId, 'community ID');
  assertValidObjectId(userId, 'user ID');

  const communityExists = await Community.exists({ _id: communityId });
  if (!communityExists) {
    throw new AppError('Community not found', 404);
  }

  const cleanTitle = parseRequiredText(title, 'Post title', 200);
  const cleanContent = parseOptionalContent(content);

  const created = await Post.create({
    authorId: userId,
    communityId,
    title: cleanTitle,
    content: cleanContent,
    score: 0,
  });

  const populated = await getPopulatedPost(created._id);
  return populated;
}

/**
 * Fetch a single non-removed post by ID.
 */
async function getPostById(postId) {
  assertValidObjectId(postId, 'post ID');
  const post = await getPopulatedPost(postId);
  if (!post) {
    throw new AppError('Post not found', 404);
  }
  return post;
}

/**
 * Update an owned post's title and/or content.
 */
async function updatePost({ postId, userId, title, content }) {
  assertValidObjectId(postId, 'post ID');
  assertValidObjectId(userId, 'user ID');

  const hasTitle = title !== undefined;
  const hasContent = content !== undefined;
  if (!hasTitle && !hasContent) {
    throw new AppError('Provide at least a title or content to update', 400);
  }

  const post = await Post.findOne({ _id: postId, removedAt: null });
  if (!post) {
    throw new AppError('Post not found', 404);
  }

  if (String(post.authorId) !== String(userId)) {
    throw new AppError('You can only edit your own posts', 403);
  }

  if (hasTitle) {
    post.title = parseRequiredText(title, 'Post title', 200);
  }
  if (hasContent) {
    post.content = parseOptionalContent(content);
  }
  post.isEdited = true;
  await post.save();

  return getPopulatedPost(post._id);
}

/**
 * Delete an owned post and clean up its votes and comments.
 */
async function deletePost({ postId, userId }) {
  assertValidObjectId(postId, 'post ID');
  assertValidObjectId(userId, 'user ID');

  const post = await Post.findOne({ _id: postId, removedAt: null }).lean();
  if (!post) {
    throw new AppError('Post not found', 404);
  }

  if (String(post.authorId) !== String(userId)) {
    throw new AppError('You can only delete your own posts', 403);
  }

  await Promise.all([deleteVotesByPostId(post._id), deleteCommentsByPostId(post._id)]);
  await Post.deleteOne({ _id: post._id });

  return {
    message: 'Post deleted',
    postId: String(post._id),
  };
}

/**
 * Generate a concise AI summary for a non-removed post.
 */
async function summarizePost(postId, options = {}) {
  assertValidObjectId(postId, 'post ID');

  const post = await Post.findOne({ _id: postId, removedAt: null })
    .populate('communityId', 'name')
    .lean();

  if (!post) {
    throw new AppError('Post not found', 404);
  }

  const result = await summarizePostContent(
    {
      title: post.title,
      content: post.content || '',
      communityName: post.communityId?.name || 'CampusReddit',
    },
    options
  );

  return {
    postId: String(post._id),
    ...result,
  };
}

module.exports = {
  listFeedPosts,
  createPost,
  getPostById,
  updatePost,
  deletePost,
  summarizePost,
};
