import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../app.js';
import { clearTestDB, setupTestDB, teardownTestDB } from './setup.js';

describe('Cross-Module Integration (Member 1 Accounts/Profiles/Search + Members 2 & 4)', () => {
  beforeAll(setupTestDB);
  beforeEach(clearTestDB);
  afterAll(teardownTestDB);

  it('runs end-to-end flow from registration & login through communities, search, voting, comments, profile, and chat', async () => {
    // 1. Register two real users via Member 1 auth
    const regAlice = await request(app).post('/api/auth/register').send({
      username: 'alice_cs',
      email: 'alice@campus.edu',
      password: 'password123',
    });
    expect(regAlice.status).toBe(201);

    const regBob = await request(app).post('/api/auth/register').send({
      username: 'bob_cs',
      email: 'bob@campus.edu',
      password: 'password123',
    });
    expect(regBob.status).toBe(201);

    // 2. Log in as Alice and Bob
    const loginAlice = await request(app).post('/api/auth/login').send({
      username: 'alice_cs',
      password: 'password123',
    });
    expect(loginAlice.status).toBe(200);
    const aliceToken = loginAlice.body.token;
    const aliceId = loginAlice.body.user._id;

    const loginBob = await request(app).post('/api/auth/login').send({
      username: 'bob_cs',
      password: 'password123',
    });
    expect(loginBob.status).toBe(200);
    const bobToken = loginBob.body.token;
    const bobId = loginBob.body.user._id;

    // 3. Alice creates a community and Bob joins it
    const createComm = await request(app)
      .post('/api/communities')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        name: 'AlgorithmsHub',
        title: 'Algorithms & Data Structures',
        description: 'Weekly problem solving and graph theory.',
      });
    expect(createComm.status).toBe(201);
    const communityId = createComm.body._id;

    const bobJoin = await request(app)
      .put(`/api/communities/${communityId}/membership`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobJoin.status).toBe(200);
    expect(bobJoin.body.memberCount).toBe(2);

    // 4. Member 1 search finds the new community with live member count and finds Bob
    const searchComm = await request(app).get('/api/search?q=Algorithms&type=communities');
    expect(searchComm.status).toBe(200);
    expect(searchComm.body.communities.items).toHaveLength(1);
    expect(searchComm.body.communities.items[0]._id).toBe(communityId);
    expect(searchComm.body.communities.items[0].membersCount).toBe(2);

    const searchUsers = await request(app).get('/api/search?q=bob_cs&type=users');
    expect(searchUsers.status).toBe(200);
    expect(searchUsers.body.users.items).toHaveLength(1);
    expect(searchUsers.body.users.items[0]._id).toBe(bobId);

    // 5. Alice creates a post, Bob votes & comments on it
    const createPost = await request(app)
      .post(`/api/communities/${communityId}/posts`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ title: 'Dijkstra vs Bellman-Ford', content: 'Which one for negative edges?' });
    expect(createPost.status).toBe(201);
    const postId = createPost.body.post._id;

    const voteRes = await request(app)
      .put(`/api/posts/${postId}/vote`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ value: 1 });
    expect(voteRes.status).toBe(200);
    expect(voteRes.body.score).toBe(1);

    const commentRes = await request(app)
      .post(`/api/posts/${postId}/comments`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ content: 'Bellman-Ford handles negative edge weights!' });
    expect(commentRes.status).toBe(201);

    // 6. Profile view & update via Member 1 endpoints
    const updateProfile = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ bio: 'Algorithms TA' });
    expect(updateProfile.status).toBe(200);
    expect(updateProfile.body.user.bio).toBe('Algorithms TA');

    const publicBob = await request(app)
      .get(`/api/users/${bobId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(publicBob.status).toBe(200);
    expect(publicBob.body.isOwner).toBe(false);
    expect(publicBob.body.user.email).toBeUndefined();

    // 7. User directory & Private Chat between Alice and Bob
    const dirRes = await request(app)
      .get('/api/users?q=bob')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(dirRes.status).toBe(200);
    expect(dirRes.body.users.some((u) => u._id === bobId)).toBe(true);
    expect(dirRes.body.users.some((u) => u._id === aliceId)).toBe(false);

    const convRes = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ recipientId: bobId });
    expect(convRes.status).toBe(200);

    const msgRes = await request(app)
      .post(`/api/conversations/${convRes.body.conversation._id}/messages`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ content: 'Thanks for replying on my post!' });
    expect(msgRes.status).toBe(201);

    // 8. Consolidated OpenAPI spec includes all modules
    const spec = await request(app).get('/openapi.json');
    expect(spec.status).toBe(200);
    expect(spec.body.paths['/api/auth/register']).toBeDefined();
    expect(spec.body.paths['/api/auth/login']).toBeDefined();
    expect(spec.body.paths['/api/users/me']).toBeDefined();
    expect(spec.body.paths['/api/search']).toBeDefined();
    expect(spec.body.paths['/api/communities']).toBeDefined();
    expect(spec.body.paths['/api/posts/{id}/vote']).toBeDefined();
    expect(spec.body.paths['/api/posts/{id}/comments']).toBeDefined();
    expect(spec.body.paths['/api/conversations']).toBeDefined();
  });
});
