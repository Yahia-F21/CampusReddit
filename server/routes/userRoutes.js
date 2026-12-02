const express = require('express');
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// Static routes must precede /:id so "me" and "profile" are not captured as IDs.
router.get('/', authMiddleware.optionalAuth, userController.listUsers);
router.get('/me', authMiddleware, userController.getMyProfile);
router.patch('/me', authMiddleware, userController.updateMyProfile);

router.get('/profile', authMiddleware, userController.getMyProfile);
router.put('/profile', authMiddleware, userController.updateMyProfile);

router.get('/:id', authMiddleware.optionalAuth, userController.getUserById);
router.patch('/:id', authMiddleware, userController.updateUserById);
router.put('/:id', authMiddleware, userController.updateUserById);

module.exports = router;
