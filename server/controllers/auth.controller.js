const bcrypt = require('bcryptjs');
const User = require('../models/User');
const MainAgent = require('../models/MainAgent');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../middleware/auth');
const { ROLES, AGENT_STATUSES } = require('../config/constants');

// ─── Register (Public — Main Agent Only) ─────────────────────
exports.register = async (req, res, next) => {
  try {
    const {
      email, password, agentVariant, contactPersonName,
      companyName, phone, country, city,
      mouExpiryDate,
    } = req.body;

    // Check existing user
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    // Validate uploaded docs
    const mouDocData = req.uploadedFiles?.mouDoc || null;
    const businessCertData = req.uploadedFiles?.businessCert || null;

    if (!mouDocData) {
      return res.status(400).json({ success: false, message: 'MOU document is required for registration.' });
    }

    // Create user account (inactive until approved)
    const user = new User({
      email,
      passwordHash: password,
      role: ROLES.MAIN_AGENT,
      isActive: false, // Activated on Admin approval
      mustChangePassword: false,
    });
    await user.save();

    // Create Main Agent profile
    const agent = new MainAgent({
      userId: user._id,
      agentVariant,
      contactPersonName,
      companyName: agentVariant === 'company' ? companyName : undefined,
      email,
      phone,
      country,
      city,
      mouExpiryDate: new Date(mouExpiryDate),
      mouDocUrl: mouDocData.url,
      mouDocKey: mouDocData.key,
      businessCertUrl: businessCertData?.url || null,
      businessCertKey: businessCertData?.key || null,
      status: AGENT_STATUSES.PENDING_REVIEW,
    });
    await agent.save();

    // Update user with agent reference
    user.mainAgentRef = agent._id;
    await user.save();

    res.status(201).json({
      success: true,
      message: 'Registration submitted successfully. You will receive an email once your account is approved.',
      data: { referenceId: agent._id },
    });
  } catch (err) {
    next(err);
  }
};

// ─── Login ───────────────────────────────────────────────────
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash +refreshTokens');

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account is not yet active. Please wait for Admin approval or contact support.',
      });
    }

    const accessToken = generateAccessToken(user._id, user.role);
    const refreshToken = generateRefreshToken(user._id);

    user.addRefreshToken(refreshToken);
    user.lastLogin = new Date();
    await user.save();

    // Set refresh token as HTTPOnly cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.json({
      success: true,
      data: {
        accessToken,
        user: {
          _id: user._id,
          email: user.email,
          role: user.role,
          mainAgentRef: user.mainAgentRef,
          subAgentRef: user.subAgentRef,
          mustChangePassword: user.mustChangePassword,
          preferredLanguage: user.preferredLanguage || 'en',
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── Refresh Token ───────────────────────────────────────────
exports.refresh = async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken;

    if (!token) {
      return res.status(401).json({ success: false, message: 'Refresh token not provided.' });
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(token);
    } catch {
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token.' });
    }

    const user = await User.findById(decoded.id).select('+refreshTokens');
    if (!user || !user.refreshTokens.includes(token)) {
      return res.status(401).json({ success: false, message: 'Refresh token revoked.' });
    }

    // Rotate refresh token
    user.removeRefreshToken(token);
    const newRefreshToken = generateRefreshToken(user._id);
    user.addRefreshToken(newRefreshToken);
    await user.save();

    const accessToken = generateAccessToken(user._id, user.role);

    res.cookie('refreshToken', newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({ success: true, data: { accessToken } });
  } catch (err) {
    next(err);
  }
};

// ─── Logout ──────────────────────────────────────────────────
exports.logout = async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken;

    if (token) {
      const user = await User.findById(req.user._id).select('+refreshTokens');
      if (user) {
        user.removeRefreshToken(token);
        await user.save();
      }
    }

    res.clearCookie('refreshToken');
    res.json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
};

// ─── Change Password ─────────────────────────────────────────
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current and new passwords are required.' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }

    user.passwordHash = newPassword;
    user.mustChangePassword = false;
    await user.save();

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
};

// ─── Get Me ──────────────────────────────────────────────────
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('mainAgentRef', 'contactPersonName companyName tier status country email phone')
      .populate('subAgentRef', 'fullName status mainAgentId');

    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
};

exports.updatePreferredLanguage = async (req, res, next) => {
  try {
    const { preferredLanguage } = req.body;

    if (!['en', 'zh-CN'].includes(preferredLanguage)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid language. Supported values: en, zh-CN.',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    user.preferredLanguage = preferredLanguage;
    await user.save();

    res.json({
      success: true,
      message: 'Language preference updated.',
      data: { preferredLanguage: user.preferredLanguage },
    });
  } catch (err) {
    next(err);
  }
};
