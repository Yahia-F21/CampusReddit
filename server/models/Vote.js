const mongoose = require('mongoose');

/**
 * Vote schema (Member 4).
 * Enforces at most one vote (+1 or -1) per (userId, postId) pair.
 */
const voteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      required: true,
    },
    value: {
      type: Number,
      required: true,
      enum: [1, -1],
    },
  },
  { timestamps: true }
);

voteSchema.index({ userId: 1, postId: 1 }, { unique: true });
voteSchema.index({ postId: 1 });

const Vote = mongoose.models.Vote || mongoose.model('Vote', voteSchema);

module.exports = Vote;
