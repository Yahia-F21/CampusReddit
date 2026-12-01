import mongoose from 'mongoose';

/**
 * Community schema (Member 2).
 */
const communitySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, required: true, maxlength: 500 },
    creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const Community =
  mongoose.models.Community || mongoose.model('Community', communitySchema);
