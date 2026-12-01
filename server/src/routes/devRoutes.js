import { Router } from 'express';
import mongoose from 'mongoose';
import { Post } from '../models/Post.js';
import { User } from '../models/User.js';

const router = Router();

/**
 * Dev-only standalone demo bootstrap (ALLOW_DEV_AUTH_STUB=true).
 * Seeds 3 students and 2 sample posts if empty so Member 4's UI works before Members 1-3 merge.
 */
router.get('/dev/bootstrap', async (_req, res, next) => {
  try {
    let users = await User.find().select('_id username bio').sort({ username: 1 }).lean();

    if (users.length === 0) {
      await User.insertMany([
        { username: 'yahia', email: 'yahia@campus.edu', passwordHash: 'dev_stub', bio: 'CS Junior · Member 4' },
        { username: 'sara', email: 'sara@campus.edu', passwordHash: 'dev_stub', bio: 'Web Dev TA' },
        { username: 'omar', email: 'omar@campus.edu', passwordHash: 'dev_stub', bio: 'Backend & Databases' },
      ]);
      users = await User.find().select('_id username bio').sort({ username: 1 }).lean();
    }

    let posts = await Post.find().populate('authorId', 'username').sort({ createdAt: -1 }).lean();
    if (posts.length === 0) {
      const dummyCommunityId = new mongoose.Types.ObjectId();
      await Post.insertMany([
        {
          authorId: users[1]?._id || users[0]._id,
          communityId: dummyCommunityId,
          title: 'Understanding MongoDB Transactions & Reddit Voting Concurrency',
          content:
            'Why does switching an upvote (+1) to a downvote (-1) decrease the post score by 2? Because delta = desiredValue - previousValue! Try clicking the vote arrows, adding nested replies, or messaging a classmate in Private Chat.',
          score: 12,
        },
        {
          authorId: users[0]._id,
          communityId: dummyCommunityId,
          title: 'Campus Study Group: Web Dev Fall 2026 Project Check-in',
          content:
            'Drop your questions about Express middleware, Mongoose schemas, Socket.IO real-time events, and React recursive comment trees below!',
          score: 5,
        },
      ]);
      posts = await Post.find().populate('authorId', 'username').sort({ createdAt: -1 }).lean();
    }

    res.json({ users, posts });
  } catch (err) {
    next(err);
  }
});

export default router;
