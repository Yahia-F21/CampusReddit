import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

/**
 * Shared credential verifier used by Express middleware and Socket.IO handshake.
 * Returns `{ userId, error }` where `userId` is a validated string ObjectId.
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
 * Strict authentication middleware (Member 1 contract).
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

/**
 * Optional authentication middleware for public community reads (Member 2 contract).
 * Sets `req.user` when valid credentials are sent; leaves it unset for guests.
 */
export function optionalAuth(req, res, next) {
  const hasBearer = Boolean(req.headers.authorization);
  const hasDevHeader =
    process.env.ALLOW_DEV_AUTH_STUB === 'true' && Boolean(req.headers['x-dev-user-id']);

  if (!hasBearer && !hasDevHeader) {
    return next();
  }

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
