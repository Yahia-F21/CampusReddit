import { Server } from 'socket.io';
import { resolveAuthenticatedUserId } from './middleware/auth.js';
import { canJoinConversationRoom, sendPrivateMessage } from './services/chatService.js';
import { emitMessageToParticipants } from './controllers/chatController.js';

/**
 * Attach authenticated Socket.IO handlers to the shared HTTP server (Member 4 bonus).
 */
export function attachSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    },
  });

  // Authenticate every WebSocket handshake before accepting the connection.
  io.use((socket, next) => {
    const { userId, error } = resolveAuthenticatedUserId({
      authorizationHeader: socket.handshake.headers?.authorization,
      rawToken: socket.handshake.auth?.token,
      devUserId: socket.handshake.auth?.devUserId,
    });

    if (!userId) {
      return next(new Error(error || 'Authentication required'));
    }

    socket.user = { id: userId };
    return next();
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
