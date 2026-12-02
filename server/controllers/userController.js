const userService = require('../services/userService');

const getMyProfile = async (req, res, next) => {
  try {
    const user = await userService.getUserProfile(req.user._id);
    return res.status(200).json({ user, isOwner: true });
  } catch (error) {
    return next(error);
  }
};

const getUserById = async (req, res, next) => {
  try {
    const result = await userService.getPublicUserProfile(
      req.params.id,
      req.user?._id || null
    );
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

const updateMyProfile = async (req, res, next) => {
  try {
    const updatedUser = await userService.updateUserProfile(
      req.user._id,
      req.user._id,
      req.body
    );
    return res.status(200).json({
      message: 'Profile updated successfully',
      user: updatedUser,
    });
  } catch (error) {
    return next(error);
  }
};

const updateUserById = async (req, res, next) => {
  try {
    const updatedUser = await userService.updateUserProfile(
      req.params.id,
      req.user._id,
      req.body
    );
    return res.status(200).json({
      message: 'Profile updated successfully',
      user: updatedUser,
    });
  } catch (error) {
    return next(error);
  }
};

const listUsers = async (req, res, next) => {
  try {
    const users = await userService.listUsers(req.user?._id || null, {
      q: req.query.q,
      limit: req.query.limit,
    });
    return res.status(200).json({ users });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  listUsers,
  getMyProfile,
  getUserById,
  updateMyProfile,
  updateUserById,
};
