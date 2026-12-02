const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');

/**
 * Shared credential verifier used by Express middleware and Socket.IO handshake.
 * Returns `{ user, userId, error }`.
 */
const resolveAuthenticatedUser = async ({ authorizationHeader, rawToken } = {}) => {
  const token =
    rawToken ||
    (authorizationHeader && authorizationHeader.startsWith('Bearer ')
      ? authorizationHeader.slice(7).trim()
      : null);

  if (!token) {
    return {
      user: null,
      userId: null,
      error: 'Access denied. Missing or invalid Authorization header.',
    };
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const candidateId = decoded.id || decoded.userId || decoded.sub;

    if (!candidateId || !mongoose.Types.ObjectId.isValid(candidateId)) {
      return { user: null, userId: null, error: 'Invalid token user identifier.' };
    }

    const user = await User.findById(candidateId).select('-password');
    if (!user) {
      return {
        user: null,
        userId: null,
        error: 'Unauthorized. User associated with this token no longer exists.',
      };
    }

    return { user, userId: String(user._id), error: null };
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return {
        user: null,
        userId: null,
        error: 'Token has expired. Please log in again.',
      };
    }
    if (error.name === 'JsonWebTokenError') {
      return { user: null, userId: null, error: 'Invalid token.' };
    }
    return { user: null, userId: null, error: 'Unauthorized access.' };
  }
};

const authMiddleware = async (req, res, next) => {
  const { user, error } = await resolveAuthenticatedUser({
    authorizationHeader: req.headers.authorization,
  });

  if (!user) {
    return res.status(401).json({ message: error });
  }

  req.user = user;
  return next();
};

const optionalAuthMiddleware = async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }

  const { user } = await resolveAuthenticatedUser({
    authorizationHeader: authHeader,
  });
  req.user = user || null;
  return next();
};

module.exports = authMiddleware;
module.exports.requireAuth = authMiddleware;
module.exports.optionalAuth = optionalAuthMiddleware;
module.exports.resolveAuthenticatedUser = resolveAuthenticatedUser;
