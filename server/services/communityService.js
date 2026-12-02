const { communityMongoRepo } = require('../repositories/communityMongoRepo');
const { AppError } = require('../utils/AppError');
const { assertValidObjectId, parseRequiredText } = require('../utils/validation');

const sameId = (a, b) => String(a) === String(b);

/**
 * Community & moderation service (Member 2, integrated with shared models & AppError).
 */
function createCommunityService(repo = communityMongoRepo) {
  async function getCommunityOrThrow(cid) {
    assertValidObjectId(cid, 'ID');
    const community = await repo.findCommunity(cid);
    if (!community) {
      throw new AppError('Community not found', 404);
    }
    return community;
  }

  async function buildCommunityView(community, userId) {
    const [memberCount, isMember] = await Promise.all([
      repo.countMembers(community._id),
      userId ? repo.isMember(community._id, userId) : Promise.resolve(false),
    ]);
    return {
      ...community,
      memberCount,
      membersCount: memberCount,
      isMember,
      isModerator: userId ? sameId(community.creatorId, userId) : false,
    };
  }

  return {
    async create(body, userId) {
      const name = typeof body?.name === 'string' ? body.name.trim() : '';
      const title = typeof body?.title === 'string' ? body.title.trim() : '';
      const description = typeof body?.description === 'string' ? body.description.trim() : '';

      if (!/^[A-Za-z0-9_]{3,21}$/.test(name)) {
        throw new AppError('Name must be 3–21 letters, numbers or underscores.', 400);
      }
      if (!description || description.length > 500) {
        throw new AppError('Description must be 1–500 characters.', 400);
      }
      if (title.length > 100) {
        throw new AppError('Community title cannot exceed 100 characters.', 400);
      }

      let community;
      try {
        community = await repo.createCommunity({
          name,
          slug: name.toLowerCase(),
          title,
          description,
          creatorId: userId,
        });
      } catch (err) {
        if (err.code === 11000) {
          throw new AppError('Community name already exists', 409);
        }
        throw err;
      }

      await repo.join(community._id, userId);
      return buildCommunityView(community, userId);
    },

    async list(userId, joinedOnly = false) {
      const all = await repo.listCommunities();
      const views = await Promise.all(all.map((c) => buildCommunityView(c, userId)));
      return joinedOnly ? views.filter((c) => c.isMember) : views;
    },

    async detail(cid, userId) {
      return buildCommunityView(await getCommunityOrThrow(cid), userId);
    },

    async join(cid, userId) {
      const community = await getCommunityOrThrow(cid);
      await repo.join(community._id, userId);
      return buildCommunityView(community, userId);
    },

    async leave(cid, userId) {
      const community = await getCommunityOrThrow(cid);
      await repo.leave(community._id, userId);
      return buildCommunityView(community, userId);
    },

    async createPost(cid, body, userId) {
      const community = await getCommunityOrThrow(cid);
      assertValidObjectId(userId, 'user ID');

      const title = parseRequiredText(body?.title, 'Post title', 200);
      let content = '';
      if (body?.content !== undefined && body?.content !== null) {
        if (typeof body.content !== 'string') {
          throw new AppError('Post content must be a string', 400);
        }
        content = body.content.trim();
        if (content.length > 10000) {
          throw new AppError('Post content cannot exceed 10000 characters', 400);
        }
      }

      const post = await repo.createPost({
        authorId: userId,
        communityId: community._id,
        title,
        content,
        score: 0,
      });

      return { post };
    },

    async posts(cid, query = {}) {
      await getCommunityOrThrow(cid);
      const sort = query.sort ?? 'new';
      const page = Number(query.page ?? 1);
      const limit = Number(query.limit ?? 10);

      if (
        !['new', 'top'].includes(sort) ||
        !Number.isSafeInteger(page) ||
        page < 1 ||
        page > 100000 ||
        !Number.isSafeInteger(limit) ||
        limit < 1 ||
        limit > 50
      ) {
        throw new AppError('Invalid sort, page or limit', 400);
      }

      const { items, total } = await repo.listPosts(cid, { sort, page, limit });
      return {
        items,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    },

    async moderate(cid, type, itemId, userId) {
      const community = await getCommunityOrThrow(cid);
      assertValidObjectId(itemId, 'item ID');

      if (!sameId(community.creatorId, userId)) {
        throw new AppError('Only the community creator can moderate this community', 403);
      }

      let removed = false;
      if (type === 'post') {
        removed = await repo.removePost(itemId, community._id, userId);
      } else if (type === 'comment') {
        const comment = await repo.findComment(itemId);
        const post = comment ? await repo.findPost(String(comment.postId)) : null;
        if (!post || !sameId(post.communityId, community._id)) {
          throw new AppError('Comment not found in this community', 404);
        }
        removed = await repo.removeComment(itemId, post._id, userId);
      } else {
        throw new AppError('Type must be post or comment', 400);
      }

      if (!removed) {
        throw new AppError('Item not found in this community', 404);
      }

      return { message: `${type} removed` };
    },
  };
}

const communityService = createCommunityService();

module.exports = {
  createCommunityService,
  communityService,
};
