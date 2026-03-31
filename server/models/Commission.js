const mongoose = require('mongoose');
const { COMMISSION_STATUSES, CURRENCIES } = require('../config/constants');

const CommissionSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: [true, 'applicationId is required'],
      unique: true, // One commission per application
    },

    // The recipient of funds — always the Main Agent (The MOU Lock)
    mainAgentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MainAgent',
      required: [true, 'mainAgentId (commission recipient) is required'],
      index: true,
    },

    // Commission amount
    amount: {
      type: Number,
      required: [true, 'Commission amount is required'],
      min: [0, 'Commission amount cannot be negative'],
    },
    currency: {
      type: String,
      enum: Object.values(CURRENCIES),
      default: CURRENCIES.USD,
    },

    // GOLDEN RULE: Snapshot the rate used at time of calculation
    // Never reference the live tier — rates can change!
    calculationSnap: {
      tier: {
        type: String,
        required: true,
      },
      rate: {
        type: Number,
        required: true, // Percentage at time of calculation
      },
      baseFeeUSD: {
        type: Number,
        required: true, // The enrollment fee used as the base
      },
      enrolledAt: {
        type: Date,
        required: true,
      },
      calculatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    },

    // Status Workflow
    status: {
      type: String,
      enum: Object.values(COMMISSION_STATUSES),
      default: COMMISSION_STATUSES.PENDING,
    },

    // Payment
    paymentProofUrl: { type: String, default: null },
    paymentProofKey: { type: String, default: null }, // R2 key
    paymentReference: { type: String, trim: true }, // Bank transfer ref
    paidAt: { type: Date, default: null },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    notes: { type: String, trim: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ─── Indexes ──────────────────────────────────────────────────
CommissionSchema.index({ mainAgentId: 1, status: 1 });
CommissionSchema.index({ status: 1 });
CommissionSchema.index({ createdAt: -1 });

// ─── Virtual: Formatted Amount ────────────────────────────────
CommissionSchema.virtual('formattedAmount').get(function () {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: this.currency,
  }).format(this.amount);
});

module.exports = mongoose.model('Commission', CommissionSchema);
