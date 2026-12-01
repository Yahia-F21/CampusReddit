import Community from '../models/Community.js';
import Membership from '../models/Membership.js';
import { Post, Comment } from '../models/DemoContent.js';
import { fixtures } from './fixtures.js';
export async function initMongo(seed = false) {
    await Promise.all([Community.init(), Membership.init(), Post.init(), Comment.init()]);
    if (seed && await Community.countDocuments() === 0) {
        const f = fixtures();
        for (const [model, rows] of [[Community, f.communities], [Post, f.posts], [Comment, f.comments]])
            for (const row of rows)
                await model.updateOne({ _id: row._id }, { $setOnInsert: row }, { upsert: true });
        for (const row of f.memberships)
            await Membership.updateOne(row, { $setOnInsert: row }, { upsert: true });
    }
}
export const mongoRepository = {
    async createCommunity(input) { return (await Community.create(input)).toObject(); },
    findCommunity(cid) { return Community.findById(cid).lean(); },
    listCommunities() { return Community.find().sort({ name: 1 }).lean(); },
    async join(cid, uid) { try {
        await Membership.updateOne({ communityId: cid, userId: uid }, { $setOnInsert: { communityId: cid, userId: uid } }, { upsert: true });
    }
    catch (e) {
        if (e.code !== 11000)
            throw e;
    } },
    async leave(cid, uid) { await Membership.deleteOne({ communityId: cid, userId: uid }); },
    async isMember(cid, uid) { return Boolean(await Membership.exists({ communityId: cid, userId: uid })); },
    countMembers(cid) { return Membership.countDocuments({ communityId: cid }); },
    async listPosts(cid, { sort, page, limit }) { const filter = { communityId: cid, removedAt: null }; const order = sort === 'top' ? { score: -1, createdAt: -1, _id: -1 } : { createdAt: -1, _id: -1 }; const [items, total] = await Promise.all([Post.find(filter).sort(order).skip((page - 1) * limit).limit(limit).lean(), Post.countDocuments(filter)]); return { items, total }; },
    findPost(pid) { return Post.findOne({ _id: pid, removedAt: null }).lean(); },
    findComment(cid) { return Comment.findOne({ _id: cid, removedAt: null }).lean(); },
    async removePost(pid, cid, uid) { const r = await Post.updateOne({ _id: pid, communityId: cid, removedAt: null }, { $set: { removedAt: new Date(), removedBy: uid } }); return r.modifiedCount === 1; },
    async removeComment(commentId, postId, uid) { const r = await Comment.updateOne({ _id: commentId, postId, removedAt: null }, { $set: { removedAt: new Date(), removedBy: uid } }); return r.modifiedCount === 1; },
    listComments(pid) { return Comment.find({ postId: pid }).sort({ createdAt: 1, _id: 1 }).lean(); }
};
