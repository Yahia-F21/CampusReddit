import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { Comment } from '../models/Comment.js';
import { Community } from '../models/Community.js';
import { Membership } from '../models/Membership.js';
import { Post } from '../models/Post.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { assertValidObjectId } from '../utils/validation.js';

const router = Router();

async function ensureDemoSeeded() {
  let users = await User.find().select('_id username bio').sort({ username: 1 }).lean();
  if (users.length === 0) {
    await User.insertMany([
      { username: 'yahia', email: 'yahia@campus.edu', passwordHash: 'dev_stub', bio: 'CS Junior · Member 4' },
      { username: 'sara', email: 'sara@campus.edu', passwordHash: 'dev_stub', bio: 'Web Dev TA · r/WebDevelopment Creator' },
      { username: 'omar', email: 'omar@campus.edu', passwordHash: 'dev_stub', bio: 'Backend & Databases' },
    ]);
    users = await User.find().select('_id username bio').sort({ username: 1 }).lean();
  }

  const yahia = users.find((u) => u.username === 'yahia') || users[0];
  const sara = users.find((u) => u.username === 'sara') || users[0];
  const omar = users.find((u) => u.username === 'omar') || users[0];

  let webDev = await Community.findOne({ slug: 'webdevelopment' }).lean();
  let campusLife = await Community.findOne({ slug: 'campuslife' }).lean();

  if (!webDev) {
    webDev = (
      await Community.create({
        name: 'WebDevelopment',
        slug: 'webdevelopment',
        description: 'Ask questions, share REST API resources and discuss CampusReddit labs.',
        creatorId: sara._id,
      })
    ).toObject();
    await Membership.updateOne(
      { communityId: webDev._id, userId: sara._id },
      { $setOnInsert: { communityId: webDev._id, userId: sara._id } },
      { upsert: true }
    );
  }

  if (!campusLife) {
    campusLife = (
      await Community.create({
        name: 'CampusLife',
        slug: 'campuslife',
        description: 'Everything about life, study groups and events on campus.',
        creatorId: yahia._id,
      })
    ).toObject();
    await Membership.updateOne(
      { communityId: campusLife._id, userId: yahia._id },
      { $setOnInsert: { communityId: campusLife._id, userId: yahia._id } },
      { upsert: true }
    );
  }

  // Re-attach any earlier seeded dev posts that lacked a real Community record.
  const allCommunityIds = (await Community.find().select('_id').lean()).map((c) => c._id);
  await Post.updateMany(
    { communityId: { $nin: allCommunityIds } },
    { $set: { communityId: webDev._id } }
  );

  const webPostCount = await Post.countDocuments({ communityId: webDev._id, removedAt: null });
  if (webPostCount === 0) {
    const p1 = await Post.create({
      authorId: omar._id,
      communityId: webDev._id,
      title: 'How do REST APIs & MongoDB Transactions work together?',
      content:
        'Try voting, switching from +1 to -1 (-2 score delta), adding nested replies, or testing r/WebDevelopment moderator controls (u/sara is creator!).',
      score: 12,
    });
    await Post.create({
      authorId: yahia._id,
      communityId: webDev._id,
      title: 'Example spam post for testing moderator removal',
      content: 'Log in as u/sara (community creator) to test removing this post cleanly.',
      score: 0,
    });

    const c1 = await Comment.create({
      authorId: yahia._id,
      postId: p1._id,
      parentCommentId: null,
      content: 'GET reads data and PUT/POST updates state safely inside transactions.',
    });
    await Comment.create({
      authorId: sara._id,
      postId: p1._id,
      parentCommentId: c1._id,
      content: 'Exactly! Plus the unique (userId, postId) index prevents duplicate votes.',
    });
  }

  const campusPostCount = await Post.countDocuments({ communityId: campusLife._id, removedAt: null });
  if (campusPostCount === 0) {
    await Post.create({
      authorId: sara._id,
      communityId: campusLife._id,
      title: 'Study group this week near the Engineering Library',
      content: 'Reply below if you want to review Express middleware and React trees together!',
      score: 5,
    });
  }

  return users;
}

/**
 * GET /api/dev/bootstrap (and /api/demo/users alias)
 * Seeds demo users, communities, posts, and comments once if empty.
 */
router.get('/dev/bootstrap', async (_req, res, next) => {
  try {
    const users = await ensureDemoSeeded();
    const posts = await Post.find({ removedAt: null })
      .populate('authorId', 'username')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ users, posts });
  } catch (err) {
    next(err);
  }
});

router.get('/demo/users', async (_req, res, next) => {
  try {
    const users = await ensureDemoSeeded();
    res.json(users.map((u) => ({ id: String(u._id), username: u.username })));
  } catch (err) {
    next(err);
  }
});

async function issueDevToken(req, res, next) {
  try {
    const { userId } = req.body ?? {};
    assertValidObjectId(userId, 'user ID');

    const user = await User.findById(userId).select('_id username bio').lean();
    if (!user) {
      throw new AppError('Demo user not found', 404);
    }

    const token = jwt.sign(
      { id: String(user._id), sub: String(user._id) },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '2h' }
    );

    res.json({
      user: { _id: String(user._id), id: String(user._id), username: user.username, bio: user.bio },
      token,
    });
  } catch (err) {
    next(err);
  }
}

router.post('/dev/login', issueDevToken);
router.post('/demo/login', issueDevToken);

export default router;
