import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import {
  authHeaderFor,
  clearTestDB,
  createTestCommunity,
  createTestPost,
  createTestUser,
  setupTestDB,
  teardownTestDB,
} from './setup.js';

describe('Cross-Member Integration (Member 2 + Member 4)', () => {
  beforeAll(setupTestDB);
  beforeEach(clearTestDB);
  afterAll(teardownTestDB);

  it('rejects voting and commenting on moderator-removed posts', async () => {
    const mod = await createTestUser('mod');
    const student = await createTestUser('student');
    const community = await createTestCommunity(mod._id, 'WebDevelopment');
    const post = await createTestPost(student._id, 'Spam Post', community._id, 0);

    const modDel = await request(app)
      .delete(`/api/communities/${community._id}/moderation/post/${post._id}`)
      .set('Authorization', authHeaderFor(mod._id));
    expect(modDel.status).toBe(200);

    const voteRemoved = await request(app)
      .put(`/api/posts/${post._id}/vote`)
      .set('Authorization', authHeaderFor(student._id))
      .send({ value: 1 });
    expect(voteRemoved.status).toBe(404);

    const readComments = await request(app).get(`/api/posts/${post._id}/comments`);
    expect(readComments.status).toBe(404);

    const addComment = await request(app)
      .post(`/api/posts/${post._id}/comments`)
      .set('Authorization', authHeaderFor(student._id))
      .send({ content: 'Too late!' });
    expect(addComment.status).toBe(404);
  });

  it('shows [removed by moderator] placeholder, preserves nested replies, and blocks replies to moderated comments', async () => {
    const mod = await createTestUser('mod');
    const alice = await createTestUser('alice');
    const bob = await createTestUser('bob');
    const community = await createTestCommunity(mod._id, 'WebDevelopment');
    const post = await createTestPost(alice._id, 'API Design', community._id, 0);

    const parent = await request(app)
      .post(`/api/posts/${post._id}/comments`)
      .set('Authorization', authHeaderFor(alice._id))
      .send({ content: 'Original comment to be moderated' });
    const parentId = parent.body.comment._id;

    const child = await request(app)
      .post(`/api/posts/${post._id}/comments`)
      .set('Authorization', authHeaderFor(bob._id))
      .send({ content: 'Helpful nested reply from Bob', parentCommentId: parentId });
    expect(child.status).toBe(201);

    const modRes = await request(app)
      .delete(`/api/communities/${community._id}/moderation/comment/${parentId}`)
      .set('Authorization', authHeaderFor(mod._id));
    expect(modRes.status).toBe(200);

    const tree = await request(app).get(`/api/posts/${post._id}/comments`);
    expect(tree.status).toBe(200);
    expect(tree.body.comments).toHaveLength(1);
    expect(tree.body.comments[0].content).toBe('[removed by moderator]');
    expect(tree.body.comments[0].authorId).toBeNull();
    expect(tree.body.comments[0].replies).toHaveLength(1);
    expect(tree.body.comments[0].replies[0].content).toBe('Helpful nested reply from Bob');

    const replyToRemoved = await request(app)
      .post(`/api/posts/${post._id}/comments`)
      .set('Authorization', authHeaderFor(bob._id))
      .send({ content: 'Reply under removed', parentCommentId: parentId });
    expect(replyToRemoved.status).toBe(400);

    const editRemoved = await request(app)
      .patch(`/api/comments/${parentId}`)
      .set('Authorization', authHeaderFor(alice._id))
      .send({ content: 'Bypass edit' });
    expect(editRemoved.status).toBe(404);
  });

  it('reflects Member 4 votes in Member 2 community Top feed sorting and serves consolidated Swagger', async () => {
    const user = await createTestUser('yahia');
    const community = await createTestCommunity(user._id, 'CampusLife');
    const p1 = await createTestPost(user._id, 'Post 1', community._id, 0);
    const p2 = await createTestPost(user._id, 'Post 2', community._id, 0);

    await request(app)
      .put(`/api/posts/${p1._id}/vote`)
      .set('Authorization', authHeaderFor(user._id))
      .send({ value: 1 });

    const topFeed = await request(app).get(`/api/communities/${community._id}/posts?sort=top`);
    expect(topFeed.status).toBe(200);
    expect(topFeed.body.items[0]._id).toBe(String(p1._id));
    expect(topFeed.body.items[0].score).toBe(1);
    expect(topFeed.body.items[1]._id).toBe(String(p2._id));

    const specRes = await request(app).get('/openapi.json');
    expect(specRes.status).toBe(200);
    expect(specRes.body.paths['/api/communities']).toBeDefined();
    expect(specRes.body.paths['/api/posts/{id}/vote']).toBeDefined();
    expect(specRes.body.paths['/api/conversations']).toBeDefined();
  });
});
