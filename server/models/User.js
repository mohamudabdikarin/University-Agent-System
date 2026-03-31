const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { ROLES } = require('../config/constants');

const UserSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 8,
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      required: [true, 'Role is required'],
      default: ROLES.MAIN_AGENT,
    },
    preferredLanguage: {
      type: String,
      enum: ['en', 'zh-CN'],
      default: 'en',
    },
    // Reference to the agent profile (if role = mainAgent or subAgent)
    mainAgentRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MainAgent',
      default: null,
    },
    subAgentRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SubAgent',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    mustChangePassword: {
      type: Boolean,
      default: true,
    },
    lastLogin: {
      type: Date,
      default: null,
    },
    // Stored refresh tokens (array for multi-device support)
    refreshTokens: {
      type: [String],
      default: [],
      select: false,
    },
    // Partial reset token for password recovery
    passwordResetToken: {
      type: String,
      select: false,
    },
    passwordResetExpires: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.passwordHash;
        delete ret.refreshTokens;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// ─── Indexes ──────────────────────────────────────────────────
// Note: email index is created automatically by unique:true above
UserSchema.index({ role: 1 });
UserSchema.index({ mainAgentRef: 1 });

// ─── Pre-save: Hash password ──────────────────────────────────
UserSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash')) return next();
  this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
  next();
});

// ─── Instance Methods ─────────────────────────────────────────
UserSchema.methods.comparePassword = async function (candidate) {
  return bcrypt.compare(candidate, this.passwordHash);
};

UserSchema.methods.addRefreshToken = function (token) {
  // Keep max 5 tokens (multi-device support)
  this.refreshTokens = [...this.refreshTokens.slice(-4), token];
};

UserSchema.methods.removeRefreshToken = function (token) {
  this.refreshTokens = this.refreshTokens.filter((t) => t !== token);
};

module.exports = mongoose.model('User', UserSchema);
