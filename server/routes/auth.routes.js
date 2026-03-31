const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth');
const { uploadAgentDocuments } = require('../middleware/upload');

// Public routes
router.post('/register', uploadAgentDocuments, authController.register);
router.post('/login', authController.login);
router.post('/refresh', authController.refresh);

// Protected routes
router.post('/logout', protect, authController.logout);
router.get('/me', protect, authController.getMe);
router.patch('/change-password', protect, authController.changePassword);
router.patch('/language', protect, authController.updatePreferredLanguage);

module.exports = router;
