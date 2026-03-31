const mongoose = require('mongoose');
const { SUB_AGENT_STATUSES } = require('../config/constants');

const SubAgentSchema = new mongoose.Schema(
  {
    subAgentId: {
      type: String,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },

    // GOLDEN RULE: Immutable after creation
    mainAgentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MainAgent',
      required: [true, 'mainAgentId is required — Sub-Agents must be linked to a Main Agent'],
      immutable: true,
      index: true,
    },

    // Personal Info (declared by Main Agent)
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
    },
    phone: { type: String, trim: true },
    identityNumber: {
      type: String,
      required: [true, 'Identity number is required'],
      trim: true,
      uppercase: true,
    },
    roleDescription: { type: String, trim: true },
    country: { type: String, trim: true },
    city: { type: String, trim: true },

    // Identity Document (uploaded to R2)
    idDocUrl: { type: String, default: null },
    idDocKey: { type: String, default: null },

    // Status — can only be set by Admin
    status: {
      type: String,
      enum: Object.values(SUB_AGENT_STATUSES),
      default: SUB_AGENT_STATUSES.PENDING_APPROVAL,
    },
    rejectionReason: {
      type: String,
      default: null,
      // Populated when status → rejected
    },

    // Timestamps for approval tracking
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: { type: Date, default: null },

    // Declared by (the Main Agent user who submitted the declaration)
    declaredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    adminNotes: { type: String, trim: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

// ─── Indexes ──────────────────────────────────────────────────
SubAgentSchema.index({ mainAgentId: 1, status: 1 });
SubAgentSchema.index({ email: 1 });
SubAgentSchema.index({ mainAgentId: 1, identityNumber: 1 }, { unique: true });

// ─── Guard: mainAgentId immutability ──────────────────────────
SubAgentSchema.pre('save', function (next) {
  if (!this.isNew && this.isModified('mainAgentId')) {
    return next(new Error('mainAgentId cannot be changed after creation.'));
  }
  next();
});

SubAgentSchema.pre('save', async function (next) {
  if (!this.isNew || this.subAgentId) return next();
  const year = new Date().getFullYear();
  const regex = new RegExp(`^SA-${year}-\\d{4}$`);
  const last = await this.constructor
    .findOne({ subAgentId: regex })
    .sort({ createdAt: -1 })
    .select('subAgentId')
    .lean();
  const lastSeq = last?.subAgentId ? parseInt(last.subAgentId.split('-').pop(), 10) || 0 : 0;
  this.subAgentId = `SA-${year}-${String(lastSeq + 1).padStart(4, '0')}`;
  next();
});

module.exports = mongoose.model('SubAgent', SubAgentSchema);
