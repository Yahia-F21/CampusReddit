import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { Post } from '../src/models/Post.js';
import { Vote } from '../src/models/Vote.js';
import { deleteVotesByPostId } from '../src/services/voteService.js';
import {
  authHeaderFor,
  clearTestDB,
  createTestPost,
  createTestUser,
  setupTestDB,
  teardownTestDB,
} from './setup.js';

describe('Member 4 · Voting API & Concurrency', () => {
  beforeAll(setupTestDB);
  beforeEach(clearTestDB);
  afterAll(teardownTestDB);

  it('rejects unauthenticated requests, bad IDs, invalid values, and missing posts', async () => {
    const user = await createTestUser('ali');
    const token = authHeaderFor(user._id);

    const noAuth = await request(app).put('/api/posts/507f1f77bcf86cd799439011/vote').send({ value: 1 });
    expect(noAuth.status).toBe(401);

    const badId = await request(app)
      .put('/api/posts/not-an-id/vote')
      .set('Authorization', token)
      .send({ value: 1 });
    expect(badId.status).toBe(400);

    const badValue = await request(app)
      .put('/api/posts/507f1f77bcf86cd799439011/vote')
      .set('Authorization', token)
      .send({ value: 2 });
    expect(badValue.status).toBe(400);

    const missingPost = await request(app)
      .put('/api/posts/507f1f77bcf86cd799439011/vote')
      .set('Authorization', token)
      .send({ value: 1 });
    expect(missingPost.status).toBe(404);
  });

  it('handles upvote (+1), switch to downvote (-2 delta), idempotent repeat, and removal (+1 delta)', async () => {
    const user = await createTestUser('sara');
    const post = await createTestPost(user._id);
    const token = authHeaderFor(user._id);

    const up = await request(app)
      .put(`/api/posts/${post._id}/vote`)
      .set('Authorization', token)
      .send({ value: 1 });
    expect(up.status).toBe(200);
    expect(up.body).toEqual({ postId: String(post._id), score: 1, userVote: 1 });

    const switchDown = await request(app)
      .put(`/api/posts/${post._id}/vote`)
      .set('Authorization', token)
      .send({ value: -1 });
    expect(switchDown.status).toBe(200);
    expect(switchDown.body).toEqual({ postId: String(post._id), score: -1, userVote: -1 });

    const repeat = await request(app)
      .put(`/api/posts/${post._id}/vote`)
      .set('Authorization', token)
      .send({ value: -1 });
    expect(repeat.status).toBe(200);
    expect(repeat.body.score).toBe(-1);

    const getMine = await request(app)
      .get(`/api/posts/${post._id}/vote`)
      .set('Authorization', token);
    expect(getMine.status).toBe(200);
    expect(getMine.body.userVote).toBe(-1);

    const remove = await request(app)
      .put(`/api/posts/${post._id}/vote`)
      .set('Authorization', token)
      .send({ value: 0 });
    expect(remove.status).toBe(200);
    expect(remove.body).toEqual({ postId: String(post._id), score: 0, userVote: 0 });
    expect(await Vote.countDocuments({ postId: post._id })).toBe(0);
  });

  it('maintains exact score when 15 different users vote simultaneously', async () => {
    const author = await createTestUser('author');
    const post = await createTestPost(author._id);

    const voters = await Promise.all(
      Array.from({ length: 15 }, (_, idx) => createTestUser(`voter_${idx}`))
    );

    const responses = await Promise.all(
      voters.map((voter, idx) =>
        request(app)
          .put(`/api/posts/${post._id}/vote`)
          .set('Authorization', authHeaderFor(voter._id))
          .send({ value: idx < 12 ? 1 : -1 })
      )
    );

    for (const res of responses) {
      expect(res.status).toBe(200);
    }

    const updatedPost = await Post.findById(post._id).lean();
    expect(updatedPost.score).toBe(9);
    expect(await Vote.countDocuments({ postId: post._id })).toBe(15);
  });

  it('prevents duplicate votes when the same user sends 10 simultaneous upvote requests', async () => {
    const user = await createTestUser('spammer');
    const post = await createTestPost(user._id);
    const token = authHeaderFor(user._id);

    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(app)
          .put(`/api/posts/${post._id}/vote`)
          .set('Authorization', token)
          .send({ value: 1 })
      )
    );

    for (const res of responses) {
      expect(res.status).toBe(200);
      expect(res.body.userVote).toBe(1);
    }

    const updatedPost = await Post.findById(post._id).lean();
    expect(updatedPost.score).toBe(1);
    expect(await Vote.countDocuments({ userId: user._id, postId: post._id })).toBe(1);
  });

  it('deletes all votes for a post via shared deleteVotesByPostId helper', async () => {
    const u1 = await createTestUser('u1');
    const u2 = await createTestUser('u2');
    const post = await createTestPost(u1._id);

    await request(app).put(`/api/posts/${post._id}/vote`).set('Authorization', authHeaderFor(u1._id)).send({ value: 1 });
    await request(app).put(`/api/posts/${post._id}/vote`).set('Authorization', authHeaderFor(u2._id)).send({ value: -1 });
    expect(await Vote.countDocuments({ postId: post._id })).toBe(2);

    await deleteVotesByPostId(post._id);
    expect(await Vote.countDocuments({ postId: post._id })).toBe(0);
  });
});
