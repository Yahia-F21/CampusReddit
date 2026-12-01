import mongoose from 'mongoose';

/**
 * Stub schema matching Member 3's Posts collection contract.
 * Member 4 updates `score` atomically inside vote transactions.
 */
const postSchema = new mongoose.Schema(
  {
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    communityId: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true },
    title: { type: String, required: true, trim: true },
    content: { type: String, default: '' },
    score: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

export const Post = mongoose.model('Post', postSchema);
