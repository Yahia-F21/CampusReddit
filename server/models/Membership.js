const mongoose = require('mongoose');

/**
 * Membership schema (Member 2).
 * Enforces one membership record per (userId, communityId) pair.
 */
const membershipSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    communityId: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true },
  },
  { timestamps: true }
);

membershipSchema.index({ userId: 1, communityId: 1 }, { unique: true });
membershipSchema.index({ communityId: 1 });

const Membership =
  mongoose.models.Membership || mongoose.model('Membership', membershipSchema);

module.exports = Membership;
