const {
  findOrCreateConversation,
  getConversationMessages,
  listUserConversations,
  sendPrivateMessage,
} = require('../services/chatService');

/**
 * Broadcast a newly persisted private message to every participant's Socket.IO room.
 */
function emitMessageToParticipants(io, participantIds, conversationId, message) {
  if (!io) return;
  const payload = { conversationId: String(conversationId), message };
  for (const participantId of participantIds) {
    io.to(`user:${participantId}`).emit('message:new', payload);
  }
}

async function getConversations(req, res, next) {
  try {
    const conversations = await listUserConversations(req.user.id);
    res.status(200).json({ conversations });
  } catch (err) {
    next(err);
  }
}

async function startConversation(req, res, next) {
  try {
    const { recipientId } = req.body ?? {};
    const conversation = await findOrCreateConversation({
      userId: req.user.id,
      recipientId,
    });
    res.status(200).json({ conversation });
  } catch (err) {
    next(err);
  }
}

async function listMessages(req, res, next) {
  try {
    const result = await getConversationMessages({
      conversationId: req.params.id,
      userId: req.user.id,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

async function postMessage(req, res, next) {
  try {
    const { content } = req.body ?? {};
    const { message, participantIds } = await sendPrivateMessage({
      conversationId: req.params.id,
      senderId: req.user.id,
      content,
    });

    emitMessageToParticipants(req.app.get('io'), participantIds, req.params.id, message);
    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  emitMessageToParticipants,
  getConversations,
  startConversation,
  listMessages,
  postMessage,
};
