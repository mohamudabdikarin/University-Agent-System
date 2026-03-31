const mongoose = require('mongoose');
const { AGENT_VARIANTS, AGENT_TIERS, AGENT_STATUSES, COMMISSION_RATES } = require('../config/constants');

const BankDetailsSchema = new mongoose.Schema(
  {
    accountName: { type: String, trim: true },
    bankName: { type: String, trim: true },
    accountNumber: { type: String, trim: true },
    swiftCode: { type: String, trim: true, uppercase: true },
    bankCountry: { type: String, trim: true },
  },
  { _id: false }
);

const MainAgentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },

    // Agent Profile
    agentVariant: {
      type: String,
      enum: Object.values(AGENT_VARIANTS),
      required: [true, 'Agent variant (individual/company) is required'],
    },
    // Company-specific
    companyName: {
      type: String,
      trim: true,
      required: function () {
        return this.agentVariant === AGENT_VARIANTS.COMPANY;
      },
    },
    companyRegistrationNumber: { type: String, trim: true },
    // Contact
    contactPersonName: {
      type: String,
      trim: true,
      required: [true, 'Contact person name is required'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
    },
    phone: { type: String, trim: true },
    country: {
      type: String,
      required: [true, 'Country is required'],
      trim: true,
    },
    city: { type: String, trim: true },
    address: { type: String, trim: true },

    // Tier & Commission
    tier: {
      type: String,
      enum: Object.values(AGENT_TIERS),
      default: AGENT_TIERS.BRONZE,
    },
    commissionRate: {
      type: Number,
      default: function () {
        return COMMISSION_RATES[this.tier] || COMMISSION_RATES.bronze;
      },
    },

    // MOU
    mouDocUrl: { type: String, default: null },
    mouDocKey: { type: String, default: null }, // R2 key for deletion
    mouSignedDate: { type: Date, default: null },
    mouExpiryDate: {
      type: Date,
      required: [true, 'MOU expiry date is required'],
    },

    // Business Documents
    businessCertUrl: { type: String, default: null },
    businessCertKey: { type: String, default: null },

    // Status
    status: {
      type: String,
      enum: Object.values(AGENT_STATUSES),
      default: AGENT_STATUSES.PENDING_REVIEW,
    },

    // Banking
    bankDetails: { type: BankDetailsSchema, default: () => ({}) },

    // Internal admin notes
    adminNotes: { type: String, trim: true },

    // Approved by
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ─── Indexes ──────────────────────────────────────────────────
// Note: userId index is created automatically by unique:true above
MainAgentSchema.index({ status: 1 });
MainAgentSchema.index({ country: 1 });
MainAgentSchema.index({ tier: 1 });
MainAgentSchema.index({ mouExpiryDate: 1 });

// ─── Virtual: Days Until MOU Expiry ──────────────────────────
MainAgentSchema.virtual('mouDaysRemaining').get(function () {
  if (!this.mouExpiryDate) return null;
  const now = new Date();
  const diff = this.mouExpiryDate - now;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
});

// ─── Virtual: Display Name ────────────────────────────────────
MainAgentSchema.virtual('displayName').get(function () {
  return this.agentVariant === AGENT_VARIANTS.COMPANY
    ? this.companyName
    : this.contactPersonName;
});

// ─── Post-save: Cascade Sub-Agent Deactivation ────────────────
MainAgentSchema.post('save', async function (doc) {
  const suspendedStatuses = [AGENT_STATUSES.SUSPENDED, AGENT_STATUSES.TERMINATED];

  if (suspendedStatuses.includes(doc.status)) {
    const SubAgent = mongoose.model('SubAgent');
    const User = mongoose.model('User');

    // Cascade: suspend all sub-agents linked to this main agent
    await SubAgent.updateMany(
      { mainAgentId: doc._id, status: 'active' },
      { status: 'suspended' }
    );

    // Deactivate linked user accounts
    const subAgents = await SubAgent.find({ mainAgentId: doc._id }).select('userId');
    const userIds = subAgents.map((sa) => sa.userId);
    await User.updateMany({ _id: { $in: userIds } }, { isActive: false });

    // Also deactivate the main agent's own user account if terminated
    if (doc.status === AGENT_STATUSES.TERMINATED) {
      await User.findByIdAndUpdate(doc.userId, { isActive: false });
    }

    console.log(
      `[CASCADE] ${suspendedStatuses.includes(doc.status) ? 'Cascade deactivated' : ''} sub-agents for MainAgent ${doc._id}`
    );
  }
});

// ─── Pre-save: Sync commissionRate with tier ──────────────────
MainAgentSchema.pre('save', function (next) {
  if (this.isModified('tier')) {
    this.commissionRate = COMMISSION_RATES[this.tier] || COMMISSION_RATES.bronze;
  }
  next();
});

module.exports = mongoose.model('MainAgent', MainAgentSchema);
