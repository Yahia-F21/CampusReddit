import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { Comment } from '../src/models/Comment.js';
import { deleteCommentsByPostId, deleteCommentSubtree } from '../src/services/commentService.js';
import {
  authHeaderFor,
  clearTestDB,
  createTestPost,
  createTestUser,
  setupTestDB,
  teardownTestDB,
} from './setup.js';

describe('Member 4 · Nested Comments API', () => {
  beforeAll(setupTestDB);
  beforeEach(clearTestDB);
  afterAll(teardownTestDB);

  it('creates top-level comments and nested replies and builds the tree in GET', async () => {
    const ali = await createTestUser('ali');
    const sara = await createTestUser('sara');
    const post = await createTestPost(ali._id);

    const c1 = await request(app)
      .post(`/api/posts/${post._id}/comments`)
      .set('Authorization', authHeaderFor(ali._id))
      .send({ content: 'First top-level comment' });
    expect(c1.status).toBe(201);
    expect(c1.body.comment.authorId.username).toBe('ali');

    const c2 = await request(app)
      .post(`/api/posts/${post._id}/comments`)
      .set('Authorization', authHeaderFor(sara._id))
      .send({ content: 'Nested reply to Ali', parentCommentId: c1.body.comment._id });
    expect(c2.status).toBe(201);

    const c3 = await request(app)
      .post(`/api/posts/${post._id}/comments`)
      .set('Authorization', authHeaderFor(ali._id))
      .send({ content: 'Level-3 reply to Sara', parentCommentId: c2.body.comment._id });
    expect(c3.status).toBe(201);

    const list = await request(app).get(`/api/posts/${post._id}/comments`);
    expect(list.status).toBe(200);
    expect(list.body.totalCount).toBe(3);
    expect(list.body.comments).toHaveLength(1);
    expect(list.body.comments[0].content).toBe('First top-level comment');
    expect(list.body.comments[0].replies[0].content).toBe('Nested reply to Ali');
    expect(list.body.comments[0].replies[0].replies[0].content).toBe('Level-3 reply to Sara');
  });

  it('rejects empty comments and parentCommentId belonging to a different post', async () => {
    const user = await createTestUser('omar');
    const postA = await createTestPost(user._id, 'Post A');
    const postB = await createTestPost(user._id, 'Post B');
    const token = authHeaderFor(user._id);

    const blank = await request(app)
      .post(`/api/posts/${postA._id}/comments`)
      .set('Authorization', token)
      .send({ content: '    ' });
    expect(blank.status).toBe(400);

    const parentOnA = await request(app)
      .post(`/api/posts/${postA._id}/comments`)
      .set('Authorization', token)
      .send({ content: 'Comment on Post A' });
    expect(parentOnA.status).toBe(201);

    const crossPostReply = await request(app)
      .post(`/api/posts/${postB._id}/comments`)
      .set('Authorization', token)
      .send({
        content: 'Trying to attach reply to wrong post',
        parentCommentId: parentOnA.body.comment._id,
      });
    expect(crossPostReply.status).toBe(400);
    expect(crossPostReply.body.message).toMatch(/same|belong to this post/i);
  });

  it('enforces author ownership on PATCH and DELETE and cascades subtree deletion', async () => {
    const owner = await createTestUser('owner');
    const outsider = await createTestUser('outsider');
    const post = await createTestPost(owner._id);

    const root = await request(app)
      .post(`/api/posts/${post._id}/comments`)
      .set('Authorization', authHeaderFor(owner._id))
      .send({ content: 'Original comment' });
    const rootId = root.body.comment._id;

    const child = await request(app)
      .post(`/api/posts/${post._id}/comments`)
      .set('Authorization', authHeaderFor(outsider._id))
      .send({ content: 'Outsider reply', parentCommentId: rootId });
    const childId = child.body.comment._id;

    const illegalEdit = await request(app)
      .patch(`/api/comments/${rootId}`)
      .set('Authorization', authHeaderFor(outsider._id))
      .send({ content: 'Hacked!' });
    expect(illegalEdit.status).toBe(403);

    const validEdit = await request(app)
      .patch(`/api/comments/${rootId}`)
      .set('Authorization', authHeaderFor(owner._id))
      .send({ content: 'Updated comment' });
    expect(validEdit.status).toBe(200);
    expect(validEdit.body.comment.content).toBe('Updated comment');
    expect(validEdit.body.comment.isEdited).toBe(true);

    const illegalDelete = await request(app)
      .delete(`/api/comments/${rootId}`)
      .set('Authorization', authHeaderFor(outsider._id));
    expect(illegalDelete.status).toBe(403);

    const validDelete = await request(app)
      .delete(`/api/comments/${rootId}`)
      .set('Authorization', authHeaderFor(owner._id));
    expect(validDelete.status).toBe(200);
    expect(validDelete.body.deletedCount).toBe(2);
    expect(validDelete.body.deletedIds).toEqual(expect.arrayContaining([rootId, childId]));
    expect(await Comment.countDocuments({ postId: post._id })).toBe(0);
  });

  it('supports shared moderator and post-cleanup deletion helpers', async () => {
    const user = await createTestUser('student');
    const post = await createTestPost(user._id);
    const token = authHeaderFor(user._id);

    const c1 = await request(app)
      .post(`/api/posts/${post._id}/comments`)
      .set('Authorization', token)
      .send({ content: 'Mod target' });
    await request(app)
      .post(`/api/posts/${post._id}/comments`)
      .set('Authorization', token)
      .send({ content: 'Reply under mod target', parentCommentId: c1.body.comment._id });
    await request(app)
      .post(`/api/posts/${post._id}/comments`)
      .set('Authorization', token)
      .send({ content: 'Separate root comment' });

    const modRes = await deleteCommentSubtree(c1.body.comment._id);
    expect(modRes.deletedCount).toBe(2);
    expect(await Comment.countDocuments({ postId: post._id })).toBe(1);

    await deleteCommentsByPostId(post._id);
    expect(await Comment.countDocuments({ postId: post._id })).toBe(0);
  });
});
