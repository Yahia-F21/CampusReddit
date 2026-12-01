import { Comment } from '../models/Comment.js';
import { Community } from '../models/Community.js';
import { Membership } from '../models/Membership.js';
import { Post } from '../models/Post.js';

/**
 * MongoDB repository backing Member 2's Community & Moderation service
 * using the team's shared Mongoose models.
 */
export const communityMongoRepo = {
  async createCommunity(input) {
    return (await Community.create(input)).toObject();
  },

  findCommunity(cid) {
    return Community.findById(cid).lean();
  },

  listCommunities() {
    return Community.find().sort({ name: 1 }).lean();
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
  },

  async leave(cid, uid) {
    await Membership.deleteOne({ communityId: cid, userId: uid });
  },

  async isMember(cid, uid) {
    return Boolean(await Membership.exists({ communityId: cid, userId: uid }));
  },

  countMembers(cid) {
    return Membership.countDocuments({ communityId: cid });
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
        .populate('authorId', 'username')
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
