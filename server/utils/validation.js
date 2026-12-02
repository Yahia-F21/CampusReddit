const mongoose = require('mongoose');
const { AppError } = require('./AppError');

/**
 * Ensure a route param or foreign ID is a valid 24-hex-char MongoDB ObjectId.
 */
function assertValidObjectId(id, label = 'ID') {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}`, 400);
  }
}

/**
 * Validate and trim required text input within [1, maxLength] characters.
 */
function parseRequiredText(value, fieldName = 'Content', maxLength = 5000) {
  if (typeof value !== 'string') {
    throw new AppError(`${fieldName} must be a string`, 400);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new AppError(`${fieldName} cannot be empty`, 400);
  }
  if (trimmed.length > maxLength) {
    throw new AppError(`${fieldName} cannot exceed ${maxLength} characters`, 400);
  }
  return trimmed;
}

module.exports = {
  assertValidObjectId,
  parseRequiredText,
};
