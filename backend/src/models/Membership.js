import mongoose from 'mongoose';
const schema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    communityId: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true }
}, { timestamps: true });
// The database prevents a user from joining the same community twice.
schema.index({ userId: 1, communityId: 1 }, { unique: true });
schema.index({ communityId: 1 });
export default mongoose.models.Membership || mongoose.model('Membership', schema);
