const mongoose = require('mongoose');
const Post = require('../models/Post');
const Vote = require('../models/Vote');
const { AppError } = require('../utils/AppError');
const { assertValidObjectId } = require('../utils/validation');

const VALID_VOTE_VALUES = new Set([1, -1, 0]);
const MAX_TRANSACTION_RETRIES = 15;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientTransactionError(err) {
  if (!err) return false;
  const hasTransientLabel =
    typeof err.hasErrorLabel === 'function' &&
    (err.hasErrorLabel('TransientTransactionError') ||
      err.hasErrorLabel('UnknownTransactionCommitResult'));
  // 112 = WriteConflict, 11000 = DuplicateKey on concurrent first-time insert
  return hasTransientLabel || err.code === 112 || err.code === 11000;
}

function isStandaloneMongoError(err) {
  if (!err) return false;
  return (
    err.code === 20 ||
    /Transaction numbers are only allowed on a replica set/i.test(err.message || '')
  );
}

/**
 * Execute `work(session)` inside a MongoDB replica-set transaction,
 * automatically retrying transient write/commit conflicts with jittered backoff.
 */
async function runInTransaction(work) {
  for (let attempt = 1; attempt <= MAX_TRANSACTION_RETRIES; attempt += 1) {
    const session = await mongoose.startSession();
    try {
      session.startTransaction();
      const result = await work(session);
      await session.commitTransaction();
      return result;
    } catch (err) {
      if (session.inTransaction()) {
        await session.abortTransaction().catch(() => {});
      }
      if (isTransientTransactionError(err) && attempt < MAX_TRANSACTION_RETRIES) {
        const backoffMs = Math.min(80, 10 * attempt) + Math.floor(Math.random() * 20);
        await wait(backoffMs);
        continue;
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }
}

/**
 * Atomic non-transaction fallback for standalone MongoDB instances (e.g., local dev mongod).
 */
async function castVoteStandalone({ postId, userId, value }) {
  const post = await Post.findOne({ _id: postId, removedAt: null });
  if (!post) {
    throw new AppError('Post not found', 404);
  }

  let delta = 0;

  if (value === 0) {
    const deleted = await Vote.findOneAndDelete({ userId, postId }).lean();
    delta = deleted ? -deleted.value : 0;
  } else {
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      try {
        const previous = await Vote.findOneAndUpdate(
          { userId, postId },
          { $set: { value } },
          { upsert: true, returnDocument: 'before', setDefaultsOnInsert: true }
        ).lean();
        const prevValue = previous ? previous.value : 0;
        delta = value - prevValue;
        break;
      } catch (err) {
        if (err.code === 11000 && attempt < 5) {
          continue;
        }
        throw err;
      }
    }
  }

  if (delta === 0) {
    return {
      postId: String(post._id),
      score: post.score,
      userVote: value,
    };
  }

  const updatedPost = await Post.findOneAndUpdate(
    { _id: postId, removedAt: null },
    { $inc: { score: delta } },
    { new: true }
  );

  if (!updatedPost) {
    throw new AppError('Post not found', 404);
  }

  return {
    postId: String(updatedPost._id),
    score: updatedPost.score,
    userVote: value,
  };
}

function assertValidPostAndUser(postId, userId) {
  assertValidObjectId(postId, 'post ID');
  assertValidObjectId(userId, 'user ID');
}

function assertValidVoteInput(postId, userId, value) {
  assertValidPostAndUser(postId, userId);
  if (!Number.isInteger(value) || !VALID_VOTE_VALUES.has(value)) {
    throw new AppError('Vote value must be 1, -1, or 0', 400);
  }
}

/**
 * Cast, switch, or remove a user's vote on a post atomically.
 * Computes delta = desiredValue - previousValue inside a MongoDB transaction
 * with standalone MongoDB fallback.
 */
async function castVote({ postId, userId, value }) {
  assertValidVoteInput(postId, userId, value);

  try {
    return await runInTransaction(async (session) => {
      const post = await Post.findOne({ _id: postId, removedAt: null }).session(session);
      if (!post) {
        throw new AppError('Post not found', 404);
      }

      const existingVote = await Vote.findOne({ userId, postId }).session(session);
      const previousValue = existingVote ? existingVote.value : 0;
      const delta = value - previousValue;

      if (delta === 0) {
        return {
          postId: String(post._id),
          score: post.score,
          userVote: previousValue,
        };
      }

      if (value === 0) {
        await Vote.deleteOne({ _id: existingVote._id }, { session });
      } else if (existingVote) {
        await Vote.updateOne(
          { _id: existingVote._id },
          { $set: { value } },
          { session }
        );
      } else {
        await Vote.create([{ userId, postId, value }], { session });
      }

      const updatedPost = await Post.findOneAndUpdate(
        { _id: postId, removedAt: null },
        { $inc: { score: delta } },
        { new: true, session }
      );

      if (!updatedPost) {
        throw new AppError('Post not found', 404);
      }

      return {
        postId: String(updatedPost._id),
        score: updatedPost.score,
        userVote: value,
      };
    });
  } catch (err) {
    if (isStandaloneMongoError(err)) {
      return castVoteStandalone({ postId, userId, value });
    }
    throw err;
  }
}

/**
 * Fetch the authenticated user's current vote (1, -1, or 0) on a post.
 */
async function getUserVoteForPost({ postId, userId }) {
  assertValidPostAndUser(postId, userId);

  const vote = await Vote.findOne({ postId, userId }).lean();
  return {
    postId: String(postId),
    userVote: vote ? vote.value : 0,
  };
}

/**
 * Shared cleanup helper when deleting a post.
 */
async function deleteVotesByPostId(postId, session = null) {
  const options = session ? { session } : {};
  return Vote.deleteMany({ postId }, options);
}

module.exports = {
  castVote,
  getUserVoteForPost,
  deleteVotesByPostId,
};
