export class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}
const same = (a, b) => String(a) === String(b);

export function validateId(value) {
    if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value)) {
        throw new HttpError(400, 'Invalid ID');
    }
    return value;
}

export function createCommunityService(repo) {
    // Shared helper: check existence before performing any action.
    async function get(cid) {
        validateId(cid);
        const c = await repo.findCommunity(cid);
        if (!c) throw new HttpError(404, 'Community not found');
        return c;
    }

    // Information for the frontend: member count, button state and role.
    async function view(c, uid) {
        return {
            ...c,
            memberCount: await repo.countMembers(c._id),
            isMember: uid ? await repo.isMember(c._id, uid) : false,
            isModerator: uid ? same(c.creatorId, uid) : false
        };
    }

    return {
        async create(body, uid) {
            const name = typeof body?.name === 'string' ? body.name.trim() : '';
            const description = typeof body?.description === 'string' ? body.description.trim() : '';
            if (!/^[A-Za-z0-9_]{3,21}$/.test(name)) {
                throw new HttpError(400, 'Name must be 3–21 letters, numbers or underscores.');
            }
            if (!description || description.length > 500) {
                throw new HttpError(400, 'Description must be 1–500 characters.');
            }
            let c;
            try {
                c = await repo.createCommunity({ name, slug: name.toLowerCase(), description, creatorId: uid });
            } catch (e) {
                if (e.code === 11000) throw new HttpError(409, 'Community name already exists');
                throw e;
            }
            await repo.join(c._id, uid);
            return view(c, uid);
        },
        async list(uid, joined = false) {
            const all = await repo.listCommunities();
            const views = await Promise.all(all.map(c => view(c, uid)));
            return joined ? views.filter(c => c.isMember) : views;
        },
        async detail(cid, uid) {
            return view(await get(cid), uid);
        },
        async join(cid, uid) {
            const c = await get(cid);
            await repo.join(c._id, uid);
            return view(c, uid);
        },
        async leave(cid, uid) {
            const c = await get(cid);
            await repo.leave(c._id, uid);
            return view(c, uid);
        },
        async posts(cid, query = {}) {
            await get(cid);
            const sort = query.sort ?? 'new';
            const page = Number(query.page ?? 1);
            const limit = Number(query.limit ?? 10);
            if (!['new', 'top'].includes(sort) || !Number.isSafeInteger(page) || page < 1 || page > 100000 || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
                throw new HttpError(400, 'Invalid sort, page or limit');
            }
            const { items, total } = await repo.listPosts(cid, { sort, page, limit });
            return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
        },
        async moderate(cid, type, itemId, uid) {
            const c = await get(cid);
            validateId(itemId);
            // A normal member is not a moderator. Never trust a role sent by the UI.
            if (!same(c.creatorId, uid)) {
                throw new HttpError(403, 'Only the community creator can moderate this community');
            }
            let removed;
            if (type === 'post') {
                removed = await repo.removePost(itemId, c._id, uid);
            } else if (type === 'comment') {
                const comment = await repo.findComment(itemId);
                const post = comment ? await repo.findPost(comment.postId.toString()) : null;
                if (!post || !same(post.communityId, c._id)) {
                    throw new HttpError(404, 'Comment not found in this community');
                }
                removed = await repo.removeComment(itemId, post._id, uid);
            } else {
                throw new HttpError(400, 'Type must be post or comment');
            }
            if (!removed) throw new HttpError(404, 'Item not found in this community');
            return { message: `${type} removed` };
        },
        // Standalone comment preview; replace with Member 4's shared read endpoint on merge.
        async comments(pid) {
            validateId(pid);
            if (!await repo.findPost(pid)) throw new HttpError(404, 'Post not found');
            const rows = await repo.listComments(pid);
            return rows.map(c => c.removedAt ? {
                _id: c._id, postId: c.postId, parentCommentId: c.parentCommentId,
                content: '[removed by moderator]', removedAt: c.removedAt
            } : c);
        }
    };
}
