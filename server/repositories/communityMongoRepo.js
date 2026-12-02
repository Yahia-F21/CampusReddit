const Comment = require('../models/Comment');
const Community = require('../models/Community');
const Membership = require('../models/Membership');
const Post = require('../models/Post');

/**
 * MongoDB repository backing Community & Moderation service
 * using the team's shared Mongoose models.
 */
const communityMongoRepo = {
  async createCommunity(input) {
    return (await Community.create(input)).toObject();
  },

  findCommunity(cid) {
    return Community.findById(cid).lean();
  },

  listCommunities() {
    return Community.find().sort({ name: 1 }).lean();
  },

  async syncMembersCount(cid) {
    const count = await Membership.countDocuments({ communityId: cid });
    await Community.updateOne({ _id: cid }, { $set: { membersCount: count } });
    return count;
  },

  async join(cid, uid) {
    try {
      await Membership.updateOne(
        { communityId: cid, userId: uid },
        { $setOnInsert: { communityId: cid, userId: uid } },
        { upsert: true }
      );
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
    await this.syncMembersCount(cid);
  },

  async leave(cid, uid) {
    await Membership.deleteOne({ communityId: cid, userId: uid });
    await this.syncMembersCount(cid);
  },

  async isMember(cid, uid) {
    return Boolean(await Membership.exists({ communityId: cid, userId: uid }));
  },

  countMembers(cid) {
    return Membership.countDocuments({ communityId: cid });
  },

  async createPost(input) {
    const created = await Post.create(input);
    return Post.findById(created._id).populate('authorId', 'username avatar').lean();
  },

  async listPosts(cid, { sort, page, limit }) {
    const filter = { communityId: cid, removedAt: null };
    const order =
      sort === 'top'
        ? { score: -1, createdAt: -1, _id: -1 }
        : { createdAt: -1, _id: -1 };

    const [items, total] = await Promise.all([
      Post.find(filter)
        .sort(order)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('authorId', 'username avatar')
        .lean(),
      Post.countDocuments(filter),
    ]);

    return { items, total };
  },

  findPost(pid) {
    return Post.findOne({ _id: pid, removedAt: null }).lean();
  },

  findComment(cid) {
    return Comment.findOne({ _id: cid, removedAt: null }).lean();
  },

  async removePost(pid, cid, uid) {
    const res = await Post.updateOne(
      { _id: pid, communityId: cid, removedAt: null },
      { $set: { removedAt: new Date(), removedBy: uid } }
    );
    return res.modifiedCount === 1;
  },

  async removeComment(commentId, postId, uid) {
    const res = await Comment.updateOne(
      { _id: commentId, postId, removedAt: null },
      { $set: { removedAt: new Date(), removedBy: uid } }
    );
    return res.modifiedCount === 1;
  },
};

module.exports = { communityMongoRepo };
