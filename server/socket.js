const { Server } = require('socket.io');
const { corsOriginValidator } = require('./config/cors');
const { resolveAuthenticatedUser } = require('./middleware/authMiddleware');
const { canJoinConversationRoom, sendPrivateMessage } = require('./services/chatService');
const { emitMessageToParticipants } = require('./controllers/chatController');

/**
 * Attach authenticated Socket.IO handlers to the shared HTTP server (Member 4 bonus).
 */
function attachSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: corsOriginValidator,
      credentials: true,
    },
  });

  // Authenticate every WebSocket handshake before accepting the connection.
  io.use(async (socket, next) => {
    try {
      const { userId, error } = await resolveAuthenticatedUser({
        authorizationHeader: socket.handshake.headers?.authorization,
        rawToken: socket.handshake.auth?.token,
      });

      if (!userId) {
        return next(new Error(error || 'Authentication required'));
      }

      socket.user = { id: userId };
      return next();
    } catch {
      return next(new Error('Authentication required'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user.id;

    // Personal room receives real-time messages across any of the user's chats.
    socket.join(`user:${userId}`);

    socket.on('conversation:join', async ({ conversationId } = {}, ack) => {
      const allowed = await canJoinConversationRoom({ conversationId, userId });
      if (!allowed) {
        if (typeof ack === 'function') ack({ ok: false, message: 'Forbidden' });
        return;
      }
      socket.join(`conversation:${conversationId}`);
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('typing:start', async ({ conversationId } = {}) => {
      const allowed = await canJoinConversationRoom({ conversationId, userId });
      if (allowed) {
        socket.to(`conversation:${conversationId}`).emit('typing:start', {
          conversationId,
          userId,
        });
      }
    });

    socket.on('typing:stop', async ({ conversationId } = {}) => {
      const allowed = await canJoinConversationRoom({ conversationId, userId });
      if (allowed) {
        socket.to(`conversation:${conversationId}`).emit('typing:stop', {
          conversationId,
          userId,
        });
      }
    });

    socket.on('message:send', async ({ conversationId, content } = {}, ack) => {
      try {
        const { message, participantIds } = await sendPrivateMessage({
          conversationId,
          senderId: userId,
          content,
        });
        emitMessageToParticipants(io, participantIds, conversationId, message);
        if (typeof ack === 'function') ack({ ok: true, message });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, message: err.message });
      }
    });
  });

  return io;
}

module.exports = { attachSocketServer };
