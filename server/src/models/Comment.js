import mongoose from 'mongoose';

/**
 * Comment schema (Member 4).
 * Supports top-level comments (parentCommentId = null) and nested replies.
 */
const commentSchema = new mongoose.Schema(
  {
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      required: true,
    },
    parentCommentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Comment',
      default: null,
    },
    content: {
      type: String,
      required: [true, 'Comment content is required'],
      trim: true,
      minlength: [1, 'Comment cannot be empty'],
      maxlength: [5000, 'Comment cannot exceed 5000 characters'],
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Fast lookup of all comments belonging to a post, ordered oldest-first.
commentSchema.index({ postId: 1, createdAt: 1 });

// Fast lookup of direct child replies when deleting or validating threads.
commentSchema.index({ parentCommentId: 1 });

export const Comment = mongoose.model('Comment', commentSchema);
