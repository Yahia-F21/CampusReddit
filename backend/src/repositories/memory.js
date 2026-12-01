import { randomBytes } from 'node:crypto';
import { fixtures } from './fixtures.js';
const id = () => randomBytes(12).toString('hex');
const same = (a, b) => String(a) === String(b);
// In-memory implementation of the same repository interface. Demo data resets on restart.
export function memoryRepository(seed = true) {
    const data = seed ? fixtures() : { communities: [], memberships: [], posts: [], comments: [] };
    return {
        async createCommunity(input) { if (data.communities.some(c => c.slug === input.slug)) {
            const e = new Error('duplicate');
            e.code = 11000;
            throw e;
        } const c = { _id: id(), ...input, createdAt: new Date() }; data.communities.push(c); return c; },
        async findCommunity(cid) { return data.communities.find(c => same(c._id, cid)) || null; },
        async listCommunities() { return [...data.communities].sort((a, b) => a.name.localeCompare(b.name)); },
        async join(cid, uid) { if (!data.memberships.some(m => same(m.communityId, cid) && same(m.userId, uid)))
            data.memberships.push({ _id: id(), communityId: cid, userId: uid, createdAt: new Date() }); },
        async leave(cid, uid) { data.memberships = data.memberships.filter(m => !(same(m.communityId, cid) && same(m.userId, uid))); },
        async isMember(cid, uid) { return data.memberships.some(m => same(m.communityId, cid) && same(m.userId, uid)); },
        async countMembers(cid) { return data.memberships.filter(m => same(m.communityId, cid)).length; },
        async listPosts(cid, { sort, page, limit }) { const all = data.posts.filter(p => same(p.communityId, cid) && !p.removedAt).sort((a, b) => (sort === 'top' ? b.score - a.score : 0) || new Date(b.createdAt) - new Date(a.createdAt) || String(b._id).localeCompare(String(a._id))); return { items: all.slice((page - 1) * limit, page * limit), total: all.length }; },
        async findPost(pid) { return data.posts.find(p => same(p._id, pid) && !p.removedAt) || null; },
        async findComment(cid) { return data.comments.find(c => same(c._id, cid) && !c.removedAt) || null; },
        async removePost(pid, cid, uid) { const p = data.posts.find(p => same(p._id, pid) && same(p.communityId, cid) && !p.removedAt); if (!p)
            return false; p.removedAt = new Date(); p.removedBy = uid; return true; },
        async removeComment(commentId, postId, uid) { const c = data.comments.find(c => same(c._id, commentId) && same(c.postId, postId) && !c.removedAt); if (!c)
            return false; c.removedAt = new Date(); c.removedBy = uid; return true; },
        async listComments(pid) { return data.comments.filter(c => same(c.postId, pid)).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)); }
    };
}
