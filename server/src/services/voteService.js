import mongoose from 'mongoose';
import { Post } from '../models/Post.js';
import { Vote } from '../models/Vote.js';
import { AppError } from '../utils/AppError.js';
import { assertValidObjectId } from '../utils/validation.js';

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
 * Computes delta = desiredValue - previousValue inside a MongoDB transaction.
 */
export async function castVote({ postId, userId, value }) {
  assertValidVoteInput(postId, userId, value);

  return runInTransaction(async (session) => {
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
}

/**
 * Fetch the authenticated user's current vote (1, -1, or 0) on a post.
 */
export async function getUserVoteForPost({ postId, userId }) {
  assertValidPostAndUser(postId, userId);

  const vote = await Vote.findOne({ postId, userId }).lean();
  return {
    postId: String(postId),
    userVote: vote ? vote.value : 0,
  };
}

/**
 * Shared cleanup helper for Member 3 / Member 2 when deleting a post.
 */
export async function deleteVotesByPostId(postId, session = null) {
  const options = session ? { session } : {};
  return Vote.deleteMany({ postId }, options);
}
