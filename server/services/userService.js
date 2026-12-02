const mongoose = require('mongoose');
const User = require('../models/User');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FORBIDDEN_FIELDS = ['role', 'password', 'username'];
const ALLOWED_FIELDS = ['bio', 'avatar', 'email'];

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const sanitizeText = (value) => {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').trim();
};

const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const getUserProfile = async (userId) => {
  const user = await User.findById(userId).select('-password');
  if (!user) {
    throw createHttpError(404, 'User not found');
  }
  return user;
};

const getPublicUserProfile = async (targetUserId, requesterId = null) => {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw createHttpError(400, 'Invalid user ID format');
  }

  const user = await User.findById(targetUserId).select('-password');
  if (!user) {
    throw createHttpError(404, 'User not found');
  }

  const isOwner = Boolean(
    requesterId && requesterId.toString() === user._id.toString()
  );

  const userObj = user.toJSON();
  if (!isOwner) {
    delete userObj.email;
  }

  return { user: userObj, isOwner };
};

const updateUserProfile = async (targetUserId, requesterId, payload) => {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw createHttpError(400, 'Invalid user ID format');
  }

  if (!requesterId || targetUserId.toString() !== requesterId.toString()) {
    throw createHttpError(403, 'Forbidden: You can only edit your own profile');
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw createHttpError(400, 'Invalid request payload');
  }

  const attemptedForbidden = FORBIDDEN_FIELDS.filter((field) =>
    Object.prototype.hasOwnProperty.call(payload, field)
  );

  if (attemptedForbidden.length > 0) {
    throw createHttpError(
      403,
      `You are not allowed to update restricted fields: ${attemptedForbidden.join(', ')}`
    );
  }

  const updates = {};

  if (Object.prototype.hasOwnProperty.call(payload, 'bio')) {
    if (typeof payload.bio !== 'string') {
      throw createHttpError(400, 'Bio must be a string');
    }
    const cleanBio = sanitizeText(payload.bio);
    if (cleanBio.length > 300) {
      throw createHttpError(400, 'Bio cannot exceed 300 characters');
    }
    updates.bio = cleanBio;
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'avatar')) {
    if (typeof payload.avatar !== 'string') {
      throw createHttpError(400, 'Avatar must be a string URL');
    }
    const cleanAvatar = payload.avatar.trim();
    if (cleanAvatar !== '' && !isValidHttpUrl(cleanAvatar)) {
      throw createHttpError(400, 'Avatar must be a valid http or https URL');
    }
    if (cleanAvatar.length > 500) {
      throw createHttpError(400, 'Avatar URL cannot exceed 500 characters');
    }
    updates.avatar = cleanAvatar;
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'email')) {
    if (typeof payload.email !== 'string') {
      throw createHttpError(400, 'Email must be a string');
    }
    const cleanEmail = payload.email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      throw createHttpError(400, 'Please provide a valid email address');
    }

    const emailInUse = await User.findOne({
      email: cleanEmail,
      _id: { $ne: targetUserId },
    });
    if (emailInUse) {
      throw createHttpError(409, 'Email is already in use by another account');
    }

    updates.email = cleanEmail;
  }

  const hasAllowedField = ALLOWED_FIELDS.some((field) =>
    Object.prototype.hasOwnProperty.call(updates, field)
  );

  if (!hasAllowedField) {
    throw createHttpError(400, 'No valid profile fields provided to update');
  }

  const updatedUser = await User.findByIdAndUpdate(
    targetUserId,
    { $set: updates },
    { new: true, runValidators: true }
  ).select('-password');

  if (!updatedUser) {
    throw createHttpError(404, 'User not found');
  }

  return updatedUser;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const listUsers = async (requesterId = null, { q = '', limit = 20 } = {}) => {
  const cleanQuery = typeof q === 'string' ? q.trim() : '';
  const parsedLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));

  const filter = {};
  if (requesterId && mongoose.Types.ObjectId.isValid(requesterId)) {
    filter._id = { $ne: requesterId };
  }
  if (cleanQuery) {
    const regex = new RegExp(escapeRegex(cleanQuery), 'i');
    filter.$or = [{ username: regex }, { bio: regex }];
  }

  return User.find(filter)
    .select('_id username bio avatar role createdAt')
    .sort({ username: 1 })
    .limit(parsedLimit)
    .lean();
};

module.exports = {
  getUserProfile,
  getPublicUserProfile,
  updateUserProfile,
  listUsers,
};
