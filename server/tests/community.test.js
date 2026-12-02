import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../app.js';
import Comment from '../models/Comment.js';
import {
  authHeaderFor,
  clearTestDB,
  createTestCommunity,
  createTestPost,
  createTestUser,
  setupTestDB,
  teardownTestDB,
} from './setup.js';

describe('Member 2 · Communities, Membership & Moderation (Integrated MongoDB)', () => {
  beforeAll(setupTestDB);
  beforeEach(clearTestDB);
  afterAll(teardownTestDB);

  it('creates community with creator as automatic member and moderator', async () => {
    const student = await createTestUser('student');

    const res = await request(app)
      .post('/api/communities')
      .set('Authorization', authHeaderFor(student._id))
      .send({ name: 'StudyGroups', description: 'Study together' });

    expect(res.status).toBe(201);
    expect(res.body.slug).toBe('studygroups');
    expect(res.body.isModerator).toBe(true);
    expect(res.body.isMember).toBe(true);
    expect(res.body.memberCount).toBe(1);
    expect(res.body.membersCount).toBe(1);
  });

  it('rejects invalid community names/descriptions (400) and duplicate case-insensitive names (409)', async () => {
    const owner = await createTestUser('owner');
    const token = authHeaderFor(owner._id);

    await createTestCommunity(owner._id, 'WebDevelopment');

    const badName = await request(app)
      .post('/api/communities')
      .set('Authorization', token)
      .send({ name: 'bad name', description: 'valid' });
    expect(badName.status).toBe(400);

    const badDesc = await request(app)
      .post('/api/communities')
      .set('Authorization', token)
      .send({ name: 'ValidName', description: '   ' });
    expect(badDesc.status).toBe(400);

    const dup = await request(app)
      .post('/api/communities')
      .set('Authorization', token)
      .send({ name: 'webdevelopment', description: 'Duplicate' });
    expect(dup.status).toBe(409);
  });

  it('handles 20 concurrent joins cleanly, idempotent leave, and creator remains moderator', async () => {
    const owner = await createTestUser('owner');
    const student = await createTestUser('student');
    const web = await createTestCommunity(owner._id, 'WebDevelopment');
    const studentToken = authHeaderFor(student._id);
    const ownerToken = authHeaderFor(owner._id);

    const joins = await Promise.all(
      Array.from({ length: 20 }, () =>
        request(app)
          .put(`/api/communities/${web._id}/membership`)
          .set('Authorization', studentToken)
      )
    );
    for (const r of joins) expect(r.status).toBe(200);

    const detailAfterJoin = await request(app)
      .get(`/api/communities/${web._id}`)
      .set('Authorization', studentToken);
    expect(detailAfterJoin.body.memberCount).toBe(2);
    expect(detailAfterJoin.body.isMember).toBe(true);

    const left = await request(app)
      .delete(`/api/communities/${web._id}/membership`)
      .set('Authorization', studentToken);
    expect(left.status).toBe(200);
    expect(left.body.memberCount).toBe(1);
    expect(left.body.isMember).toBe(false);

    const ownerLeft = await request(app)
      .delete(`/api/communities/${web._id}/membership`)
      .set('Authorization', ownerToken);
    expect(ownerLeft.status).toBe(200);
    expect(ownerLeft.body.isMember).toBe(false);
    expect(ownerLeft.body.isModerator).toBe(true);
  });

  it('creates, sorts, and paginates community posts cleanly and rejects invalid queries', async () => {
    const owner = await createTestUser('owner');
    const web = await createTestCommunity(owner._id, 'WebDevelopment');
    const p1 = await createTestPost(owner._id, 'Older Top Post', web._id, 12);
    const p2 = await createTestPost(owner._id, 'Newer Low Post', web._id, 1);

    const newest = await request(app).get(`/api/communities/${web._id}/posts?sort=new&limit=1&page=1`);
    expect(newest.status).toBe(200);
    expect(newest.body.items[0]._id).toBe(String(p2._id));
    expect(newest.body.totalPages).toBe(2);

    const top = await request(app).get(`/api/communities/${web._id}/posts?sort=top&limit=1&page=1`);
    expect(top.status).toBe(200);
    expect(top.body.items[0]._id).toBe(String(p1._id));

    const badSort = await request(app).get(`/api/communities/${web._id}/posts?sort=weird`);
    expect(badSort.status).toBe(400);

    const createdPostRes = await request(app)
      .post(`/api/communities/${web._id}/posts`)
      .set('Authorization', authHeaderFor(owner._id))
      .send({ title: 'Brand New Post', content: 'Hello world' });
    expect(createdPostRes.status).toBe(201);
    expect(createdPostRes.body.post.title).toBe('Brand New Post');
  });

  it('enforces creator-only moderation, cross-community isolation, and soft-deletes posts/comments', async () => {
    const owner = await createTestUser('owner');
    const student = await createTestUser('student');
    const web = await createTestCommunity(owner._id, 'WebDevelopment');
    const other = await createTestCommunity(student._id, 'CampusLife');

    const post = await createTestPost(student._id, 'Web Post', web._id, 3);
    const otherPost = await createTestPost(owner._id, 'Campus Post', other._id, 1);

    const rootComment = await Comment.create({
      authorId: student._id,
      postId: post._id,
      parentCommentId: null,
      content: 'Inappropriate root comment',
    });

    const nonMod = await request(app)
      .delete(`/api/communities/${web._id}/moderation/post/${post._id}`)
      .set('Authorization', authHeaderFor(student._id));
    expect(nonMod.status).toBe(403);

    const crossMod = await request(app)
      .delete(`/api/communities/${web._id}/moderation/post/${otherPost._id}`)
      .set('Authorization', authHeaderFor(owner._id));
    expect(crossMod.status).toBe(404);

    const modComment = await request(app)
      .delete(`/api/communities/${web._id}/moderation/comment/${rootComment._id}`)
      .set('Authorization', authHeaderFor(owner._id));
    expect(modComment.status).toBe(200);

    const modPost = await request(app)
      .delete(`/api/communities/${web._id}/moderation/post/${post._id}`)
      .set('Authorization', authHeaderFor(owner._id));
    expect(modPost.status).toBe(200);

    const feed = await request(app).get(`/api/communities/${web._id}/posts`);
    expect(feed.body.items).toHaveLength(0);
  });
});
