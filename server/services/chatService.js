const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const { AppError } = require('../utils/AppError');
const { assertValidObjectId, parseRequiredText } = require('../utils/validation');

function buildParticipantsKey(userA, userB) {
  return [String(userA), String(userB)].sort().join(':');
}

async function assertParticipantInConversation(conversationId, userId) {
  assertValidObjectId(conversationId, 'conversation ID');
  assertValidObjectId(userId, 'user ID');

  const conversation = await Conversation.findById(conversationId)
    .populate('participantIds', 'username avatar')
    .lean();

  if (!conversation) {
    throw new AppError('Conversation not found', 404);
  }

  const isMember = conversation.participantIds.some(
    (participant) => String(participant._id) === String(userId)
  );
  if (!isMember) {
    throw new AppError('You are not a participant in this conversation', 403);
  }

  return conversation;
}

/**
 * GET /api/conversations
 * List all private conversations involving the logged-in user, newest activity first.
 */
async function listUserConversations(userId) {
  assertValidObjectId(userId, 'user ID');

  return Conversation.find({ participantIds: userId })
    .sort({ updatedAt: -1 })
    .populate('participantIds', 'username avatar')
    .lean();
}

/**
 * POST /api/conversations
 * Find an existing 1-on-1 conversation with recipientId or create one safely.
 */
async function findOrCreateConversation({ userId, recipientId }) {
  assertValidObjectId(userId, 'user ID');
  assertValidObjectId(recipientId, 'recipient ID');

  if (String(userId) === String(recipientId)) {
    throw new AppError('Cannot start a conversation with yourself', 400);
  }

  const recipientExists = await User.exists({ _id: recipientId });
  if (!recipientExists) {
    throw new AppError('Recipient user not found', 404);
  }

  const sortedIds = [String(userId), String(recipientId)].sort();
  const participantsKey = buildParticipantsKey(userId, recipientId);

  let conversation = await Conversation.findOne({ participantsKey })
    .populate('participantIds', 'username avatar')
    .lean();

  if (!conversation) {
    try {
      const created = await Conversation.create({
        participantIds: sortedIds,
        participantsKey,
      });
      conversation = await Conversation.findById(created._id)
        .populate('participantIds', 'username avatar')
        .lean();
    } catch (err) {
      if (err.code === 11000) {
        conversation = await Conversation.findOne({ participantsKey })
          .populate('participantIds', 'username avatar')
          .lean();
      } else {
        throw err;
      }
    }
  }

  return conversation;
}

/**
 * GET /api/conversations/:id/messages
 * Verify user belongs to conversation, then return chronological message history.
 */
async function getConversationMessages({ conversationId, userId }) {
  const conversation = await assertParticipantInConversation(conversationId, userId);

  const messages = await Message.find({ conversationId })
    .sort({ createdAt: 1 })
    .populate('senderId', 'username avatar')
    .lean();

  return { conversation, messages };
}

/**
 * POST /api/conversations/:id/messages
 * Verify participant membership, save message, and update conversation preview metadata.
 */
async function sendPrivateMessage({ conversationId, senderId, content }) {
  const conversation = await assertParticipantInConversation(conversationId, senderId);
  const trimmedContent = parseRequiredText(content, 'Message content', 2000);

  const created = await Message.create({
    conversationId,
    senderId,
    content: trimmedContent,
  });

  await Conversation.updateOne(
    { _id: conversationId },
    {
      $set: {
        lastMessageText: trimmedContent.slice(0, 120),
        lastMessageAt: created.createdAt,
      },
    }
  );

  const message = await Message.findById(created._id)
    .populate('senderId', 'username avatar')
    .lean();

  return {
    message,
    participantIds: conversation.participantIds.map((p) => String(p._id)),
  };
}

async function canJoinConversationRoom({ conversationId, userId }) {
  try {
    await assertParticipantInConversation(conversationId, userId);
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  listUserConversations,
  findOrCreateConversation,
  getConversationMessages,
  sendPrivateMessage,
  canJoinConversationRoom,
};
