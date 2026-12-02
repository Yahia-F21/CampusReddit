const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,30}$/;

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const sanitizeText = (value) => {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').trim();
};

const registerUser = async ({ username, email, password }) => {
  const cleanUsername = sanitizeText(username);
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';

  if (!cleanUsername || !cleanEmail || !rawPassword) {
    throw createHttpError(400, 'Username, email, and password are required');
  }

  if (!USERNAME_REGEX.test(cleanUsername)) {
    throw createHttpError(
      400,
      'Username must be 3-30 characters and contain only letters, numbers, underscores, or hyphens'
    );
  }

  if (!EMAIL_REGEX.test(cleanEmail)) {
    throw createHttpError(400, 'Please provide a valid email address');
  }

  if (rawPassword.length < 6) {
    throw createHttpError(400, 'Password must be at least 6 characters long');
  }

  const existingUsername = await User.findOne({ username: cleanUsername });
  if (existingUsername) {
    throw createHttpError(409, 'Username is already taken');
  }

  const existingEmail = await User.findOne({ email: cleanEmail });
  if (existingEmail) {
    throw createHttpError(409, 'Email is already registered');
  }

  const hashedPassword = await bcrypt.hash(rawPassword, SALT_ROUNDS);

  await User.create({
    username: cleanUsername,
    email: cleanEmail,
    password: hashedPassword,
    role: 'user',
  });

  return { message: 'User registered successfully' };
};

const loginUser = async ({ username, email, password }) => {
  const identifier = sanitizeText(username || email);
  const rawPassword = typeof password === 'string' ? password : '';

  if (!identifier || !rawPassword) {
    throw createHttpError(400, 'Username/email and password are required');
  }

  const user = await User.findOne({
    $or: [{ username: identifier }, { email: identifier.toLowerCase() }],
  }).select('+password');
  if (!user) {
    throw createHttpError(401, 'Invalid username or password');
  }

  const isPasswordValid = await bcrypt.compare(rawPassword, user.password);
  if (!isPasswordValid) {
    throw createHttpError(401, 'Invalid username or password');
  }

  if (!process.env.JWT_SECRET) {
    throw createHttpError(500, 'JWT_SECRET is not configured on the server');
  }

  const token = jwt.sign(
    {
      id: String(user._id),
      sub: String(user._id),
      username: user.username,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  const userResponse = user.toJSON();

  return {
    token,
    user: userResponse,
  };
};

module.exports = {
  registerUser,
  loginUser,
};
