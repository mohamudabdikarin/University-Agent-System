const mongoose = require('mongoose');
const { APPLICATION_STATUSES, APPLICATION_STATUS_TRANSITIONS } = require('../config/constants');

const StudentSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    passportNumber: {
      type: String,
      required: [true, 'Passport number is required'],
      uppercase: true,
      trim: true,
    },
    dateOfBirth: { type: Date, required: true },
    nationality: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    address: { type: String, trim: true },
  },
  { _id: false }
);

const StatusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: Object.values(APPLICATION_STATUSES), required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    changedAt: { type: Date, default: Date.now },
    notes: { type: String, trim: true },
  },
  { _id: false }
);

const ApplicationSchema = new mongoose.Schema(
  {
    // Attribution — THE GOLDEN RULES
    mainAgentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MainAgent',
      required: [true, 'mainAgentId (commission owner) is required'],
      index: true,
    },
    subAgentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SubAgent',
      default: null,
      index: true,
    },

    // Student Data
    student: {
      type: StudentSchema,
      required: [true, 'Student data is required'],
    },

    // Academic Documents (R2 keys/urls array)
    academicTranscripts: [
      {
        url: String,
        key: String,
        originalName: String,
        uploadedAt: { type: Date, default: Date.now },
      },
    ],

    // Program Selection
    programName: { type: String, trim: true },
    programCode: { type: String, trim: true },
    intakeDate: { type: Date },
    intakeSemester: { type: String, trim: true }, // e.g., "September 2025"

    // Application Workflow
    status: {
      type: String,
      enum: Object.values(APPLICATION_STATUSES),
      default: APPLICATION_STATUSES.SUBMITTED,
    },
    statusHistory: [StatusHistorySchema],

    // Admin notes
    adminNotes: { type: String, trim: true },
    rejectionReason: { type: String, trim: true },

    // Back-reference to Commission (set when enrolled)
    commissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Commission',
      default: null,
    },

    // Reference number (auto-generated)
    referenceNumber: {
      type: String,
      unique: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ─── Indexes ──────────────────────────────────────────────────
ApplicationSchema.index({ 'student.passportNumber': 1 });
ApplicationSchema.index({ status: 1 });
ApplicationSchema.index({ mainAgentId: 1, status: 1 });
ApplicationSchema.index({ createdAt: -1 });

// ─── Pre-save: Generate Reference Number + Status History ─────
ApplicationSchema.pre('save', async function (next) {
  // Generate reference number on creation
  if (this.isNew) {
    const count = await mongoose.model('Application').countDocuments();
    const year = new Date().getFullYear();
    this.referenceNumber = `UAMS-${year}-${String(count + 1).padStart(5, '0')}`;

    // Initial status history entry
    this.statusHistory = [
      {
        status: APPLICATION_STATUSES.SUBMITTED,
        changedAt: new Date(),
      },
    ];
  }

  // Validate status transition
  if (!this.isNew && this.isModified('status')) {
    const prevStatus = this._previousStatus;
    const allowedNextStatuses = APPLICATION_STATUS_TRANSITIONS[prevStatus] || [];

    if (prevStatus && !allowedNextStatuses.includes(this.status)) {
      return next(
        new Error(
          `Invalid status transition: ${prevStatus} → ${this.status}. Allowed: [${allowedNextStatuses.join(', ')}]`
        )
      );
    }
  }

  next();
});

// ─── Pre-save: Passport Duplicate Check ───────────────────────
ApplicationSchema.pre('save', async function (next) {
  if (this.isNew || this.isModified('student.passportNumber')) {
    const existing = await mongoose.model('Application').findOne({
      'student.passportNumber': this.student.passportNumber,
      _id: { $ne: this._id },
    });

    if (existing) {
      return next(
        new Error(
          `Duplicate passport: A student with passport ${this.student.passportNumber} already has an application (Ref: ${existing.referenceNumber}).`
        )
      );
    }
  }
  next();
});

// Track previous status for transition validation
ApplicationSchema.pre('findOneAndUpdate', function () {
  this._previousStatus = this.getQuery().status;
});

module.exports = mongoose.model('Application', ApplicationSchema);
