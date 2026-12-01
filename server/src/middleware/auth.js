import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

/**
 * Shared credential verifier used by both Express HTTP middleware and Socket.IO handshake.
 * Returns the authenticated user's string ID, or null if unauthorized.
 */
export function resolveAuthenticatedUserId({ authorizationHeader, rawToken, devUserId }) {
  const token =
    rawToken ||
    (authorizationHeader && authorizationHeader.startsWith('Bearer ')
      ? authorizationHeader.slice(7)
      : null);

  if (token) {
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const userId = payload.id || payload.userId || payload.sub;
      if (userId && mongoose.Types.ObjectId.isValid(userId)) {
        return { userId: String(userId), error: null };
      }
      return { userId: null, error: 'Invalid token user identifier' };
    } catch {
      return { userId: null, error: 'Invalid or expired authentication token' };
    }
  }

  if (process.env.ALLOW_DEV_AUTH_STUB === 'true') {
    if (typeof devUserId === 'string' && mongoose.Types.ObjectId.isValid(devUserId)) {
      return { userId: devUserId, error: null };
    }
  }

  return { userId: null, error: 'Authentication required' };
}

/**
 * Authentication middleware matching Member 1's contract.
 * Attaches `req.user = { id }` when a valid JWT is provided.
 * Supports an explicit dev/test stub header when ALLOW_DEV_AUTH_STUB=true.
 */
export function requireAuth(req, res, next) {
  const { userId, error } = resolveAuthenticatedUserId({
    authorizationHeader: req.headers.authorization,
    devUserId: req.headers['x-dev-user-id'],
  });

  if (!userId) {
    return res.status(401).json({ message: error });
  }

  req.user = { id: userId };
  return next();
}
