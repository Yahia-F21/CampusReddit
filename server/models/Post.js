const mongoose = require('mongoose');

/**
 * Shared Posts contract (Member 2 moderation fields + Member 4 score).
 */
const postSchema = new mongoose.Schema(
  {
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    communityId: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    content: { type: String, default: '', maxlength: 10000 },
    score: { type: Number, default: 0 },
    isEdited: { type: Boolean, default: false },
    removedAt: { type: Date, default: null },
    removedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

postSchema.index({ removedAt: 1, createdAt: -1, _id: -1 });
postSchema.index({ removedAt: 1, score: -1, createdAt: -1, _id: -1 });
postSchema.index({ communityId: 1, removedAt: 1, createdAt: -1, _id: -1 });
postSchema.index({ communityId: 1, removedAt: 1, score: -1, createdAt: -1, _id: -1 });

const Post = mongoose.models.Post || mongoose.model('Post', postSchema);

module.exports = Post;
