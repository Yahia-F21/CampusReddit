// Standalone fixtures only. Replace these with Member 3/4's shared models when merging.
import mongoose from 'mongoose';
const id = mongoose.Schema.Types.ObjectId;
const postSchema = new mongoose.Schema({ communityId: { type: id, ref: 'Community', required: true }, authorId: { type: id, ref: 'User' }, title: String, content: String, score: { type: Number, default: 0 }, removedAt: { type: Date, default: null }, removedBy: { type: id, default: null } }, { timestamps: true });
postSchema.index({ communityId: 1, removedAt: 1, createdAt: -1, _id: -1 });
postSchema.index({ communityId: 1, removedAt: 1, score: -1, createdAt: -1, _id: -1 });
const commentSchema = new mongoose.Schema({ postId: { type: id, ref: 'Post', required: true }, authorId: { type: id, ref: 'User' }, parentCommentId: { type: id, ref: 'Comment', default: null }, content: String, removedAt: { type: Date, default: null }, removedBy: { type: id, default: null } }, { timestamps: true });
commentSchema.index({ postId: 1, createdAt: 1 });
export const Post = mongoose.models.Post || mongoose.model('Post', postSchema);
export const Comment = mongoose.models.Comment || mongoose.model('Comment', commentSchema);
