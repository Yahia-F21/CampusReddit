import http from 'node:http';
import request from 'supertest';
import { io as createSocketClient } from 'socket.io-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { Conversation } from '../src/models/Conversation.js';
import { Message } from '../src/models/Message.js';
import { attachSocketServer } from '../src/socket.js';
import {
  authHeaderFor,
  clearTestDB,
  createTestUser,
  setupTestDB,
  teardownTestDB,
} from './setup.js';

describe('Member 4 Bonus · Private Chat & Socket.IO', () => {
  let httpServer;
  let ioServer;
  let serverUrl;

  beforeAll(async () => {
    await setupTestDB();
    await Conversation.init();
    await Message.init();
    httpServer = http.createServer(app);
    ioServer = attachSocketServer(httpServer);
    app.set('io', ioServer);
    await new Promise((resolve) => {
      httpServer.listen(0, () => {
        const { port } = httpServer.address();
        serverUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  beforeEach(async () => {
    await Promise.all([Message.deleteMany({}), Conversation.deleteMany({})]);
    await clearTestDB();
  });

  afterAll(async () => {
    if (ioServer) await ioServer.close();
    if (httpServer) await new Promise((resolve) => httpServer.close(resolve));
    await teardownTestDB();
  });

  it('deduplicates 1-on-1 conversations regardless of who initiates and blocks outsiders', async () => {
    const ali = await createTestUser('ali');
    const sara = await createTestUser('sara');
    const intruder = await createTestUser('intruder');

    const c1 = await request(app)
      .post('/api/conversations')
      .set('Authorization', authHeaderFor(ali._id))
      .send({ recipientId: String(sara._id) });
    expect(c1.status).toBe(200);

    // Sara initiates with Ali -> should return the EXACT same conversation
    const c2 = await request(app)
      .post('/api/conversations')
      .set('Authorization', authHeaderFor(sara._id))
      .send({ recipientId: String(ali._id) });
    expect(c2.status).toBe(200);
    expect(c2.body.conversation._id).toBe(c1.body.conversation._id);

    const convId = c1.body.conversation._id;

    // Intruder cannot read or send messages in Ali & Sara's chat
    const readDenied = await request(app)
      .get(`/api/conversations/${convId}/messages`)
      .set('Authorization', authHeaderFor(intruder._id));
    expect(readDenied.status).toBe(403);

    const sendDenied = await request(app)
      .post(`/api/conversations/${convId}/messages`)
      .set('Authorization', authHeaderFor(intruder._id))
      .send({ content: 'Snooping!' });
    expect(sendDenied.status).toBe(403);
  });

  it('rejects unauthenticated sockets and delivers messages in real time over Socket.IO', async () => {
    const ali = await createTestUser('ali');
    const sara = await createTestUser('sara');
    const aliToken = authHeaderFor(ali._id).slice(7);
    const saraToken = authHeaderFor(sara._id).slice(7);

    // Unauthenticated socket rejected
    await new Promise((resolve, reject) => {
      const badSocket = createSocketClient(serverUrl, { transports: ['websocket'] });
      badSocket.on('connect', () => {
        badSocket.close();
        reject(new Error('Unauthenticated socket should not connect'));
      });
      badSocket.on('connect_error', (err) => {
        expect(err.message).toMatch(/Authentication/i);
        badSocket.close();
        resolve();
      });
    });

    const convRes = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${aliToken}`)
      .send({ recipientId: String(sara._id) });
    const convId = convRes.body.conversation._id;

    const saraSocket = createSocketClient(serverUrl, {
      auth: { token: saraToken },
      transports: ['websocket'],
    });

    await new Promise((resolve, reject) => {
      saraSocket.on('connect', resolve);
      saraSocket.on('connect_error', reject);
    });

    const receivedPromise = new Promise((resolve) => {
      saraSocket.on('message:new', (payload) => resolve(payload));
    });

    const msgRes = await request(app)
      .post(`/api/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${aliToken}`)
      .send({ content: 'Hey Sara, ready for the demo?' });
    expect(msgRes.status).toBe(201);

    const livePayload = await receivedPromise;
    expect(livePayload.conversationId).toBe(convId);
    expect(livePayload.message.content).toBe('Hey Sara, ready for the demo?');
    expect(livePayload.message.senderId.username).toBe('ali');

    saraSocket.close();

    const listRes = await request(app)
      .get('/api/conversations')
      .set('Authorization', `Bearer ${saraToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.conversations).toHaveLength(1);
    expect(listRes.body.conversations[0].lastMessageText).toBe('Hey Sara, ready for the demo?');
  });
});
