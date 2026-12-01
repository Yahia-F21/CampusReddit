import jwt from 'jsonwebtoken';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { Comment } from '../src/models/Comment.js';
import { Post } from '../src/models/Post.js';
import { User } from '../src/models/User.js';
import { Vote } from '../src/models/Vote.js';

let replSet = null;

/**
 * Boot an in-memory MongoDB replica set (required for multi-document transactions)
 * and ensure all schema indexes (such as Vote's unique compound index) are built.
 */
export async function setupTestDB() {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_campusreddit';
  process.env.ALLOW_DEV_AUTH_STUB = 'true';

  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });

  await mongoose.connect(replSet.getUri());
  await Promise.all([User.init(), Post.init(), Vote.init(), Comment.init()]);
}

export async function clearTestDB() {
  await Promise.all([
    Comment.deleteMany({}),
    Vote.deleteMany({}),
    Post.deleteMany({}),
    User.deleteMany({}),
  ]);
}

export async function teardownTestDB() {
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
    replSet = null;
  }
}

export async function createTestUser(username) {
  return User.create({
    username,
    email: `${username.toLowerCase()}@campus.edu`,
    passwordHash: 'hashed_password_stub',
    bio: `${username} bio`,
  });
}

export async function createTestPost(authorId, title = 'REST API Study Notes') {
  return Post.create({
    authorId,
    communityId: new mongoose.Types.ObjectId(),
    title,
    content: 'Detailed campus discussion post.',
    score: 0,
  });
}

export function authHeaderFor(userId) {
  const token = jwt.sign({ id: String(userId) }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
  return `Bearer ${token}`;
}
