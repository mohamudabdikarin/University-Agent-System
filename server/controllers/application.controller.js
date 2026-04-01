const Application = require('../models/Application');
const Commission = require('../models/Commission');
const MainAgent = require('../models/MainAgent');
const SubAgent = require('../models/SubAgent');
const { APPLICATION_STATUSES, APPLICATION_STATUS_TRANSITIONS, ROLES, COMMISSION_STATUSES } = require('../config/constants');
const { sendApplicationStatusEmail } = require('../utils/email');
const { escapeRegex, parsePositiveInt, isValidObjectId } = require('../utils/security');

const BASE_ENROLLMENT_FEE_USD = 5000; // Configurable base used for commission calculation

// ─── POST /api/applications ───────────────────────────────────
exports.createApplication = async (req, res, next) => {
  try {
    let { mainAgentId, student, programName, programCode, intakeDate, intakeSemester } = req.body;
    const parsedStudent =
      typeof student === 'string'
        ? JSON.parse(student)
        : student;
    student = parsedStudent;

    // Attribution logic based on role
    if (req.user.role === ROLES.MAIN_AGENT) {
      const mainAgent = await MainAgent.findOne({ userId: req.user._id });
      if (!mainAgent) return res.status(404).json({ success: false, message: 'Main Agent profile not found.' });
      if (mainAgent.status !== 'active') {
        return res.status(403).json({ success: false, message: 'Only active Main Agents can submit applications.' });
      }
      mainAgentId = mainAgent._id.toString();
    } else if (req.user.role === ROLES.SUB_AGENT) {
      const subAgent = await SubAgent.findOne({ userId: req.user._id });
      if (!subAgent || subAgent.status !== 'active') {
        return res.status(403).json({ success: false, message: 'Your Sub-Agent account is not active.' });
      }
      mainAgentId = subAgent.mainAgentId.toString();
      req.body.subAgentId = subAgent._id.toString();
    } else if (mainAgentId && !isValidObjectId(mainAgentId)) {
      return res.status(400).json({ success: false, message: 'Invalid mainAgentId.' });
    }

    if (!student?.passportNumber || !programName || !intakeDate) {
      return res.status(400).json({
        success: false,
        message: 'Student passport number, program name, and intake date are required.',
      });
    }

    const duplicate = await Application.findOne({
      'student.passportNumber': student.passportNumber,
      programName,
      intakeDate: new Date(intakeDate),
    }).select('referenceNumber');
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: `Duplicate application detected (Ref: ${duplicate.referenceNumber}).`,
      });
    }

    // Build transcript data from uploaded files
    const transcripts = [];
    if (req.uploadedFiles?.transcripts) {
      const files = Array.isArray(req.uploadedFiles.transcripts)
        ? req.uploadedFiles.transcripts
        : [req.uploadedFiles.transcripts];
      files.forEach((f) => {
        transcripts.push({ url: f.url, key: f.key, originalName: f.originalName || 'transcript' });
      });
    }

    const application = new Application({
      mainAgentId,
      subAgentId: req.body.subAgentId || null,
      student,
      academicTranscripts: transcripts,
      programName,
      programCode,
      intakeDate: intakeDate ? new Date(intakeDate) : undefined,
      intakeSemester,
    });

    await application.save();

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully.',
      data: {
        applicationId: application._id,
        referenceNumber: application.referenceNumber,
      },
    });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return res.status(400).json({ success: false, message: 'Invalid student payload format.' });
    }
    next(err);
  }
};

// ─── GET /api/applications ────────────────────────────────────
exports.listApplications = async (req, res, next) => {
  try {
    const page = parsePositiveInt(req.query.page, 1, 5000);
    const limit = parsePositiveInt(req.query.limit, 20, 100);
    const skip = (page - 1) * limit;

    let filter = {};

    // Role-based filtering
    if (req.user.role === ROLES.MAIN_AGENT) {
      const mainAgent = await MainAgent.findOne({ userId: req.user._id });
      if (!mainAgent) return res.status(404).json({ success: false, message: 'Main Agent profile not found.' });
      filter.mainAgentId = mainAgent._id;
    } else if (req.user.role === ROLES.SUB_AGENT) {
      const subAgent = await SubAgent.findOne({ userId: req.user._id });
      if (!subAgent) return res.status(404).json({ success: false, message: 'Sub-Agent profile not found.' });
      filter.subAgentId = subAgent._id;
    }

    // Additional filters
    if (req.query.status) filter.status = req.query.status;
    if (req.query.mainAgentId && [ROLES.UNIVERSITY_ADMIN, ROLES.FINANCE_STAFF].includes(req.user.role)) {
      if (!isValidObjectId(req.query.mainAgentId)) {
        return res.status(400).json({ success: false, message: 'Invalid mainAgentId.' });
      }
      filter.mainAgentId = req.query.mainAgentId;
    }
    if (req.query.search) {
      const safeSearch = String(req.query.search).trim().slice(0, 120);
      filter.$or = [
        { 'student.fullName': new RegExp(escapeRegex(safeSearch), 'i') },
        { 'student.passportNumber': new RegExp(escapeRegex(safeSearch), 'i') },
        { referenceNumber: new RegExp(escapeRegex(safeSearch), 'i') },
      ];
    }
    if (req.query.intakeDate) filter.intakeDate = { $gte: new Date(req.query.intakeDate) };

    const [applications, total] = await Promise.all([
      Application.find(filter)
        .populate('mainAgentId', 'contactPersonName companyName tier country')
        .populate('subAgentId', 'fullName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Application.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: applications,
      pagination: { total, page, pages: Math.ceil(total / limit), limit },
    });
  } catch (err) { next(err); }
};

// ─── GET /api/applications/:id ────────────────────────────────
exports.getApplication = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid application ID.' });
    }

    const application = await Application.findById(req.params.id)
      .populate('mainAgentId', 'contactPersonName companyName tier country email phone bankDetails')
      .populate('subAgentId', 'fullName email phone')
      .populate('statusHistory.changedBy', 'email')
      .populate('commissionId', 'amount currency status')
      .lean({ virtuals: true });

    if (!application) return res.status(404).json({ success: false, message: 'Application not found.' });

    if (req.user.role === ROLES.MAIN_AGENT) {
      const mainAgent = await MainAgent.findOne({ userId: req.user._id });
      if (!mainAgent || application.mainAgentId?._id.toString() !== mainAgent._id.toString()) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
    }

    // RBAC data isolation for sub-agent
    if (req.user.role === ROLES.SUB_AGENT) {
      const subAgent = await SubAgent.findOne({ userId: req.user._id });
      if (application.subAgentId?._id.toString() !== subAgent._id.toString()) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
    }

    // Add flat transcriptUrls array for client convenience
    application.transcriptUrls = (application.academicTranscripts || []).map((t) => t.url).filter(Boolean);

    res.json({ success: true, data: application });
  } catch (err) { next(err); }
};

// ─── PATCH /api/applications/:id/status ──────────────────────
exports.updateApplicationStatus = async (req, res, next) => {
  try {
    const { status, notes } = req.body;
    const application = await Application.findById(req.params.id)
      .populate('mainAgentId', 'email contactPersonName companyName commissionRate tier')
      .populate('subAgentId', 'email fullName');

    if (!application) return res.status(404).json({ success: false, message: 'Application not found.' });

    const allowed = APPLICATION_STATUS_TRANSITIONS[application.status] || [];
    if (!allowed.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot transition from ${application.status} → ${status}. Allowed: [${allowed.join(', ')}]`,
      });
    }

    application._previousStatus = application.status;
    application.status = status;
    if (notes) application.adminNotes = notes;

    application.statusHistory.push({
      status,
      changedBy: req.user._id,
      changedAt: new Date(),
      notes,
    });

    await application.save();

    // Auto-create commission on enrollment
    if (status === APPLICATION_STATUSES.ENROLLED) {
      const existingCommission = await Commission.findOne({ applicationId: application._id });
      if (!existingCommission) {
        const mainAgent = application.mainAgentId;
        const rate = mainAgent.commissionRate || 10;
        const amount = (BASE_ENROLLMENT_FEE_USD * rate) / 100;

        const newCommission = await Commission.create({
          applicationId: application._id,
          mainAgentId: mainAgent._id,
          amount,
          currency: 'USD',
          calculationSnap: {
            tier: mainAgent.tier,
            rate,
            baseFeeUSD: BASE_ENROLLMENT_FEE_USD,
            enrolledAt: new Date(),
            calculatedBy: req.user._id,
          },
          status: COMMISSION_STATUSES.PENDING,
        });

        // Write commissionId back-reference onto the application
        application.commissionId = newCommission._id;
        await application.save({ validateModifiedOnly: true });

        console.log(`[COMMISSION] Auto-created for application ${application._id}: $${amount}`);
      }
    }

    // Notify agent via email
    try {
      await sendApplicationStatusEmail({
        to: application.mainAgentId.email,
        studentName: application.student.fullName,
        applicationId: application.referenceNumber || application._id,
        newStatus: status,
      });
      if (application.subAgentId?.email) {
        await sendApplicationStatusEmail({
          to: application.subAgentId.email,
          studentName: application.student.fullName,
          applicationId: application.referenceNumber || application._id,
          newStatus: status,
        });
      }
    } catch (emailErr) {
      console.error('[EMAIL ERROR]', emailErr.message);
    }

    // Return full populated application so client can update timeline directly
    const updatedApp = await Application.findById(application._id)
      .populate('mainAgentId', 'contactPersonName companyName tier country email phone bankDetails')
      .populate('subAgentId', 'fullName email phone')
      .populate('statusHistory.changedBy', 'email')
      .lean();

    updatedApp.transcriptUrls = (updatedApp.academicTranscripts || []).map((t) => t.url).filter(Boolean);

    // Attach commission ref from newly created commission
    const commission = await Commission.findOne({ applicationId: application._id }).select('amount currency status').lean();
    if (commission) updatedApp.commissionId = commission;

    res.json({
      success: true,
      message: `Application status updated to: ${status}`,
      data: updatedApp,
    });
  } catch (err) { next(err); }
};
