const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const Comment = require('../models/Comment');
const Community = require('../models/Community');
const Conversation = require('../models/Conversation');
const Membership = require('../models/Membership');
const Message = require('../models/Message');
const Post = require('../models/Post');
const User = require('../models/User');
const Vote = require('../models/Vote');

let replSet = null;

/**
 * Boot an in-memory MongoDB replica set (required for multi-document transactions)
 * and ensure all schema indexes across Members 1-4 are built.
 */
async function setupTestDB() {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_campusreddit';

  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });

  await mongoose.connect(replSet.getUri());
  await Promise.all([
    User.init(),
    Community.init(),
    Membership.init(),
    Post.init(),
    Vote.init(),
    Comment.init(),
    Conversation.init(),
    Message.init(),
  ]);
}

async function clearTestDB() {
  await Promise.all([
    Message.deleteMany({}),
    Conversation.deleteMany({}),
    Comment.deleteMany({}),
    Vote.deleteMany({}),
    Post.deleteMany({}),
    Membership.deleteMany({}),
    Community.deleteMany({}),
    User.deleteMany({}),
  ]);
}

async function teardownTestDB() {
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
    replSet = null;
  }
}

async function createTestUser(username) {
  const password = await bcrypt.hash('password123', 4);
  return User.create({
    username,
    email: `${username.toLowerCase()}@campus.edu`,
    password,
    bio: `${username} bio`,
    role: 'user',
  });
}

async function createTestCommunity(creatorId, name = 'WebDevelopment') {
  const community = await Community.create({
    name,
    slug: name.toLowerCase(),
    description: `${name} description`,
    creatorId,
    membersCount: 1,
  });
  await Membership.create({ userId: creatorId, communityId: community._id });
  return community;
}

async function createTestPost(
  authorId,
  title = 'REST API Study Notes',
  communityId = new mongoose.Types.ObjectId(),
  score = 0
) {
  return Post.create({
    authorId,
    communityId,
    title,
    content: 'Detailed campus discussion post.',
    score,
  });
}

function authHeaderFor(userId) {
  const token = jwt.sign(
    { id: String(userId), sub: String(userId) },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
  return `Bearer ${token}`;
}

module.exports = {
  setupTestDB,
  clearTestDB,
  teardownTestDB,
  createTestUser,
  createTestCommunity,
  createTestPost,
  authHeaderFor,
};
