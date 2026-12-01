import mongoose from 'mongoose';

/**
 * Conversation schema (Member 4 bonus).
 * Represents a 1-on-1 private chat between two CampusReddit users.
 */
const conversationSchema = new mongoose.Schema(
  {
    participantIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 2,
        message: 'A private conversation must have exactly 2 participants',
      },
    },
    // Sorted "userA:userB" key prevents duplicate conversations between the same pair.
    participantsKey: {
      type: String,
      required: true,
      unique: true,
    },
    lastMessageText: {
      type: String,
      default: '',
    },
    lastMessageAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

conversationSchema.index({ participantIds: 1, updatedAt: -1 });

export const Conversation = mongoose.model('Conversation', conversationSchema);
