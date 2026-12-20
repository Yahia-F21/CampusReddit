import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../app.js';
import Comment from '../models/Comment.js';
import Membership from '../models/Membership.js';
import Post from '../models/Post.js';
import Vote from '../models/Vote.js';
import {
  authHeaderFor,
  clearTestDB,
  createTestCommunity,
  createTestPost,
  createTestUser,
  setupTestDB,
  teardownTestDB,
} from './setup.js';

describe('Member 3 · Posts, Global Feed & AI Summarization', () => {
  const savedAiEnv = {
    AI_PROVIDER: process.env.AI_PROVIDER,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    OPENAI_MODEL: process.env.OPENAI_MODEL,
  };

  beforeAll(setupTestDB);
  beforeEach(async () => {
    await clearTestDB();
    delete process.env.AI_PROVIDER;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_MODEL;
  });
  afterEach(() => {
    vi.restoreAllMocks();
    Object.entries(savedAiEnv).forEach(([key, value]) => {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    });
  });
  afterAll(teardownTestDB);

  it('creates posts via POST /api/posts and validates auth, community, and title', async () => {
    const author = await createTestUser('alice');
    const community = await createTestCommunity(author._id, 'WebDevelopment');
    const token = authHeaderFor(author._id);

    const noAuth = await request(app)
      .post('/api/posts')
      .send({ communityId: String(community._id), title: 'Unauth post' });
    expect(noAuth.status).toBe(401);

    const badCommunity = await request(app)
      .post('/api/posts')
      .set('Authorization', token)
      .send({ communityId: 'not-an-id', title: 'Bad community' });
    expect(badCommunity.status).toBe(400);

    const missingCommunity = await request(app)
      .post('/api/posts')
      .set('Authorization', token)
      .send({ communityId: '507f1f77bcf86cd799439011', title: 'Missing community' });
    expect(missingCommunity.status).toBe(404);

    const emptyTitle = await request(app)
      .post('/api/posts')
      .set('Authorization', token)
      .send({ communityId: String(community._id), title: '   ' });
    expect(emptyTitle.status).toBe(400);

    const created = await request(app)
      .post('/api/posts')
      .set('Authorization', token)
      .send({
        communityId: String(community._id),
        title: 'REST API Best Practices',
        content: 'Use proper HTTP status codes and stateless authentication.',
      });
    expect(created.status).toBe(201);
    expect(created.body.post.title).toBe('REST API Best Practices');
    expect(created.body.post.communityId.name).toBe('WebDevelopment');
    expect(created.body.post.authorId.username).toBe('alice');
    expect(created.body.post.commentCount).toBe(0);
    expect(created.body.post.isEdited).toBe(false);
  });

  it('lists global feed with New/Top sorting, pagination, joined filter, commentCount, and hides removed posts', async () => {
    const alice = await createTestUser('alice');
    const bob = await createTestUser('bob');
    const web = await createTestCommunity(alice._id, 'WebDevelopment');
    const life = await createTestCommunity(bob._id, 'CampusLife');

    // bob joins WebDevelopment so joined=true returns both communities; alice only belongs to WebDevelopment
    await Membership.create({ userId: bob._id, communityId: web._id });

    const p1 = await createTestPost(alice._id, 'Post 1 Low', web._id, 1);
    const p2 = await createTestPost(bob._id, 'Post 2 High', life._id, 10);
    const p3 = await createTestPost(alice._id, 'Post 3 Mid', web._id, 5);
    const removed = await createTestPost(bob._id, 'Removed Spam', life._id, 100);
    await Post.updateOne({ _id: removed._id }, { $set: { removedAt: new Date(), removedBy: bob._id } });

    await Comment.create({ authorId: bob._id, postId: p3._id, content: 'Nice post!' });
    await Comment.create({ authorId: alice._id, postId: p3._id, content: 'Thanks!' });
    await Comment.create({
      authorId: bob._id,
      postId: p3._id,
      content: 'Moderated comment',
      removedAt: new Date(),
      removedBy: alice._id,
    });

    const newRes = await request(app).get('/api/posts?sort=new&page=1&limit=2');
    expect(newRes.status).toBe(200);
    expect(newRes.body.total).toBe(3);
    expect(newRes.body.totalPages).toBe(2);
    expect(newRes.body.items).toHaveLength(2);
    expect(newRes.body.items.map((p) => p._id)).toEqual([String(p3._id), String(p2._id)]);
    expect(newRes.body.items[0].commentCount).toBe(2);

    const topRes = await request(app).get('/api/posts?sort=top&page=1&limit=10');
    expect(topRes.status).toBe(200);
    expect(topRes.body.items.map((p) => p._id)).toEqual([
      String(p2._id),
      String(p3._id),
      String(p1._id),
    ]);

    const page2 = await request(app).get('/api/posts?sort=top&page=2&limit=2');
    expect(page2.status).toBe(200);
    expect(page2.body.items.map((p) => p._id)).toEqual([String(p1._id)]);

    const joinedAlice = await request(app)
      .get('/api/posts?joined=true&sort=new')
      .set('Authorization', authHeaderFor(alice._id));
    expect(joinedAlice.status).toBe(200);
    expect(joinedAlice.body.items.map((p) => p._id)).toEqual([String(p3._id), String(p1._id)]);

    const badSort = await request(app).get('/api/posts?sort=popular');
    expect(badSort.status).toBe(400);
  });

  it('retrieves single posts and rejects invalid, missing, or removed post IDs', async () => {
    const alice = await createTestUser('alice');
    const community = await createTestCommunity(alice._id, 'StudyGroups');
    const post = await createTestPost(alice._id, 'Study Plan', community._id, 3);
    const removed = await createTestPost(alice._id, 'Hidden', community._id, 0);
    await Post.updateOne({ _id: removed._id }, { $set: { removedAt: new Date() } });

    const ok = await request(app).get(`/api/posts/${post._id}`);
    expect(ok.status).toBe(200);
    expect(ok.body.post.title).toBe('Study Plan');
    expect(ok.body.post.communityId.name).toBe('StudyGroups');

    const bad = await request(app).get('/api/posts/invalid-id');
    expect(bad.status).toBe(400);

    const hidden = await request(app).get(`/api/posts/${removed._id}`);
    expect(hidden.status).toBe(404);
  });

  it('enforces ownership on PATCH /api/posts/:id and marks isEdited=true', async () => {
    const alice = await createTestUser('alice');
    const bob = await createTestUser('bob');
    const community = await createTestCommunity(alice._id, 'WebDevelopment');
    const post = await createTestPost(alice._id, 'Original Title', community._id, 0);

    const emptyUpdate = await request(app)
      .patch(`/api/posts/${post._id}`)
      .set('Authorization', authHeaderFor(alice._id))
      .send({});
    expect(emptyUpdate.status).toBe(400);

    const forbidden = await request(app)
      .patch(`/api/posts/${post._id}`)
      .set('Authorization', authHeaderFor(bob._id))
      .send({ title: 'Hacked' });
    expect(forbidden.status).toBe(403);

    const updated = await request(app)
      .patch(`/api/posts/${post._id}`)
      .set('Authorization', authHeaderFor(alice._id))
      .send({ title: 'Updated Title', content: 'Updated body' });
    expect(updated.status).toBe(200);
    expect(updated.body.post.title).toBe('Updated Title');
    expect(updated.body.post.content).toBe('Updated body');
    expect(updated.body.post.isEdited).toBe(true);

    await Post.updateOne({ _id: post._id }, { $set: { removedAt: new Date() } });
    const editRemoved = await request(app)
      .patch(`/api/posts/${post._id}`)
      .set('Authorization', authHeaderFor(alice._id))
      .send({ title: 'Should Fail' });
    expect(editRemoved.status).toBe(404);
  });

  it('enforces ownership on DELETE /api/posts/:id and cascades cleanup of votes and comments', async () => {
    const alice = await createTestUser('alice');
    const bob = await createTestUser('bob');
    const community = await createTestCommunity(alice._id, 'WebDevelopment');
    const post = await createTestPost(alice._id, 'To Delete', community._id, 1);

    await Vote.create({ userId: bob._id, postId: post._id, value: 1 });
    await Comment.create({ authorId: bob._id, postId: post._id, content: 'Will be deleted' });

    const forbidden = await request(app)
      .delete(`/api/posts/${post._id}`)
      .set('Authorization', authHeaderFor(bob._id));
    expect(forbidden.status).toBe(403);

    const del = await request(app)
      .delete(`/api/posts/${post._id}`)
      .set('Authorization', authHeaderFor(alice._id));
    expect(del.status).toBe(200);
    expect(del.body.postId).toBe(String(post._id));

    expect(await Post.findById(post._id)).toBeNull();
    expect(await Vote.countDocuments({ postId: post._id })).toBe(0);
    expect(await Comment.countDocuments({ postId: post._id })).toBe(0);
  });

  it('handles POST /api/posts/:id/summarize auth, missing/removed, 503 unconfigured, 502 failure without leaking keys, and Gemini/OpenAI success', async () => {
    const alice = await createTestUser('alice');
    const community = await createTestCommunity(alice._id, 'Internships');
    const post = await createTestPost(alice._id, 'Interview Prep Guide', community._id, 2);
    const removed = await createTestPost(alice._id, 'Removed Post', community._id, 0);
    await Post.updateOne({ _id: removed._id }, { $set: { removedAt: new Date() } });
    const token = authHeaderFor(alice._id);

    const unauth = await request(app).post(`/api/posts/${post._id}/summarize`);
    expect(unauth.status).toBe(401);

    const missing = await request(app)
      .post(`/api/posts/${removed._id}/summarize`)
      .set('Authorization', token);
    expect(missing.status).toBe(404);

    // No API key configured -> 503
    const unconfigured = await request(app)
      .post(`/api/posts/${post._id}/summarize`)
      .set('Authorization', token);
    expect(unconfigured.status).toBe(503);

    // Gemini failure -> 502 and key must NOT appear in response
    process.env.AI_PROVIDER = 'gemini';
    process.env.GEMINI_API_KEY = 'super-secret-gemini-key';
    const failFetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ error: 'bad key super-secret-gemini-key' }),
    });

    const failed = await request(app)
      .post(`/api/posts/${post._id}/summarize`)
      .set('Authorization', token);
    expect(failed.status).toBe(502);
    expect(JSON.stringify(failed.body)).not.toContain('super-secret-gemini-key');
    expect(failFetch).toHaveBeenCalledTimes(1);

    // Gemini success -> 200
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'Concise Gemini summary.' }] } }],
      }),
    });

    const geminiOk = await request(app)
      .post(`/api/posts/${post._id}/summarize`)
      .set('Authorization', token);
    expect(geminiOk.status).toBe(200);
    expect(geminiOk.body).toEqual({
      postId: String(post._id),
      summary: 'Concise Gemini summary.',
      provider: 'gemini',
      model: 'gemini-3.5-flash-lite',
    });

    // OpenAI success -> 200
    process.env.AI_PROVIDER = 'openai';
    process.env.OPENAI_API_KEY = 'super-secret-openai-key';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'Concise OpenAI summary.' } }],
      }),
    });

    const openaiOk = await request(app)
      .post(`/api/posts/${post._id}/summarize`)
      .set('Authorization', token);
    expect(openaiOk.status).toBe(200);
    expect(openaiOk.body).toEqual({
      postId: String(post._id),
      summary: 'Concise OpenAI summary.',
      provider: 'openai',
      model: 'gpt-4o-mini',
    });
  });
});
