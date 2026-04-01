const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth');
const { uploadAgentDocuments } = require('../middleware/upload');
const { ensureTrustedOrigin } = require('../utils/security');

// Public routes
router.post('/register/email-code', authController.requestRegisterEmailCode);
router.post('/register', uploadAgentDocuments, authController.register);
router.post('/login', authController.login);
router.post('/password/forgot/request', authController.requestForgotPasswordCode);
router.post('/password/forgot/reset', authController.resetPasswordWithCode);
router.post('/refresh', ensureTrustedOrigin, authController.refresh);

// Protected routes
router.post('/logout', ensureTrustedOrigin, protect, authController.logout);
router.get('/me', protect, authController.getMe);
router.patch('/change-password', protect, authController.changePassword);
router.patch('/language', protect, authController.updatePreferredLanguage);

module.exports = router;
