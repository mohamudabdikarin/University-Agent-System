const crypto = require('crypto');
const User = require('../models/User');
const MainAgent = require('../models/MainAgent');
const EmailCode = require('../models/EmailCode');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../middleware/auth');
const { ROLES, AGENT_STATUSES } = require('../config/constants');
const { getRefreshTokenCookieOptions } = require('../utils/security');
const { sendVerificationCodeEmail } = require('../utils/email');

const emailRegex = /^\S+@\S+\.\S+$/;
const CODE_TTL_MS = 10 * 60 * 1000;
const CODE_MAX_ATTEMPTS = 5;
const normalizeEmail = (value = '') => String(value).trim().toLowerCase();
const normalizeCode = (value = '') => String(value).trim();
const generateVerificationCode = () => String(crypto.randomInt(100000, 1000000));
const hashVerificationCode = ({ email, purpose, code }) =>
  crypto
    .createHash('sha256')
    .update(`${normalizeEmail(email)}|${purpose}|${normalizeCode(code)}|${process.env.JWT_ACCESS_SECRET || 'uams-code-secret'}`)
    .digest('hex');

const isStrongPassword = (value) =>
  typeof value === 'string' &&
  value.length >= 12 &&
  /[A-Z]/.test(value) &&
  /[a-z]/.test(value) &&
  /[0-9]/.test(value) &&
  /[^A-Za-z0-9]/.test(value);

const persistEmailCode = async ({ email, purpose, code }) => {
  const normalizedEmail = normalizeEmail(email);
  await EmailCode.findOneAndDelete({ email: normalizedEmail, purpose });
  await EmailCode.create({
    email: normalizedEmail,
    purpose,
    codeHash: hashVerificationCode({ email: normalizedEmail, purpose, code }),
    expiresAt: new Date(Date.now() + CODE_TTL_MS),
    attempts: 0,
  });
};

const verifyEmailCode = async ({ email, purpose, code }) => {
  const normalizedEmail = normalizeEmail(email);
  const doc = await EmailCode.findOne({
    email: normalizedEmail,
    purpose,
    expiresAt: { $gt: new Date() },
  }).select('+codeHash');

  if (!doc) return false;
  if (doc.attempts >= CODE_MAX_ATTEMPTS) {
    await EmailCode.deleteOne({ _id: doc._id });
    return false;
  }

  const isValid = doc.codeHash === hashVerificationCode({ email: normalizedEmail, purpose, code });
  if (!isValid) {
    doc.attempts += 1;
    await doc.save();
    return false;
  }

  await EmailCode.deleteOne({ _id: doc._id });
  return true;
};

exports.requestRegisterEmailCode = async (req, res, next) => {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({ success: false, message: 'Invalid email address.' });
    }

    const existing = await User.findOne({ email: normalizedEmail }).select('_id');
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const code = generateVerificationCode();
    await persistEmailCode({ email: normalizedEmail, purpose: 'register', code });
    await sendVerificationCodeEmail({ to: normalizedEmail, code, purpose: 'register' });

    return res.json({ success: true, message: 'Verification code sent to your email.' });
  } catch (err) {
    return next(err);
  }
};

exports.requestForgotPasswordCode = async (req, res, next) => {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({ success: false, message: 'Invalid email address.' });
    }

    const user = await User.findOne({ email: normalizedEmail }).select('_id isActive');
    if (user) {
      try {
        const code = generateVerificationCode();
        await persistEmailCode({ email: normalizedEmail, purpose: 'forgotPassword', code });
        await sendVerificationCodeEmail({ to: normalizedEmail, code, purpose: 'forgotPassword' });
      } catch (sendErr) {
        console.error('[FORGOT_PASSWORD_EMAIL_ERROR]', sendErr.message);
      }
    }

    return res.json({
      success: true,
      message: 'If this email exists in our system, we have sent a verification code.',
    });
  } catch (err) {
    return next(err);
  }
};

exports.resetPasswordWithCode = async (req, res, next) => {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);
    const code = normalizeCode(req.body?.code);
    const newPassword = String(req.body?.newPassword || '');

    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({ success: false, message: 'Invalid email address.' });
    }
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ success: false, message: 'Verification code must be 6 digits.' });
    }
    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 12 characters and include upper, lower, number, and symbol.',
      });
    }

    const validCode = await verifyEmailCode({ email: normalizedEmail, purpose: 'forgotPassword', code });
    if (!validCode) {
      return res.status(400).json({ success: false, message: 'Invalid or expired verification code.' });
    }

    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash +refreshTokens');
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired verification code.' });
    }

    user.passwordHash = newPassword;
    user.refreshTokens = [];
    user.mustChangePassword = false;
    await user.save();

    return res.json({ success: true, message: 'Password reset successfully.' });
  } catch (err) {
    return next(err);
  }
};

// ─── Register (Public — Main Agent Only) ─────────────────────
exports.register = async (req, res, next) => {
  try {
    const {
      email, password, agentVariant, contactPersonName,
      companyName, phone, country, city,
      mouExpiryDate, emailVerificationCode,
    } = req.body;
    const normalizedEmail = normalizeEmail(email);

    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({ success: false, message: 'Invalid email address.' });
    }
    if (!/^\d{6}$/.test(String(emailVerificationCode || '').trim())) {
      return res.status(400).json({ success: false, message: 'A valid email verification code is required.' });
    }

    if (!isStrongPassword(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 12 characters and include upper, lower, number, and symbol.',
      });
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }
    const codeValid = await verifyEmailCode({
      email: normalizedEmail,
      purpose: 'register',
      code: String(emailVerificationCode).trim(),
    });
    if (!codeValid) {
      return res.status(400).json({ success: false, message: 'Invalid or expired email verification code.' });
    }

    // Validate uploaded docs
    const mouDocData = req.uploadedFiles?.mouDoc || null;
    const businessCertData = req.uploadedFiles?.businessCert || null;

    if (!mouDocData) {
      return res.status(400).json({ success: false, message: 'MOU document is required for registration.' });
    }

    // Create user account (inactive until approved)
    const user = new User({
      email: normalizedEmail,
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
      email: normalizedEmail,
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
    const normalizedEmail = normalizeEmail(email);

    if (!email || !password || !emailRegex.test(normalizedEmail)) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash +refreshTokens');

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
    res.cookie('refreshToken', refreshToken, getRefreshTokenCookieOptions());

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

    res.cookie('refreshToken', newRefreshToken, getRefreshTokenCookieOptions());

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

    res.clearCookie('refreshToken', getRefreshTokenCookieOptions());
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

    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 12 characters and include upper, lower, number, and symbol.',
      });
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
