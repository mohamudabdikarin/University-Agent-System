const Commission = require('../models/Commission');
const MainAgent = require('../models/MainAgent');
const { COMMISSION_STATUSES, ROLES } = require('../config/constants');
const { parsePositiveInt, isValidObjectId } = require('../utils/security');

// ─── GET /api/commissions ─────────────────────────────────────
// Finance view: pending payment queue grouped by Main Agent
exports.listCommissions = async (req, res, next) => {
  try {
    let filter = {};

    if (req.user.role === ROLES.MAIN_AGENT) {
      const mainAgent = await MainAgent.findOne({ userId: req.user._id });
      if (!mainAgent) return res.status(404).json({ success: false, message: 'Agent not found.' });
      filter.mainAgentId = mainAgent._id;
    }

    if (req.query.status) filter.status = req.query.status;
    if (req.query.mainAgentId && req.user.role !== ROLES.MAIN_AGENT) {
      if (!isValidObjectId(req.query.mainAgentId)) {
        return res.status(400).json({ success: false, message: 'Invalid mainAgentId.' });
      }
      filter.mainAgentId = req.query.mainAgentId;
    }

    const page = parsePositiveInt(req.query.page, 1, 5000);
    const limit = parsePositiveInt(req.query.limit, 20, 100);
    const skip = (page - 1) * limit;

    const [commissions, total] = await Promise.all([
      Commission.find(filter)
        .populate('applicationId', 'referenceNumber student.fullName intakeSemester programName')
        .populate('mainAgentId', 'contactPersonName companyName tier country bankDetails email')
        .populate('paidBy', 'email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean({ virtuals: true }),
      Commission.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: commissions,
      pagination: { total, page, pages: Math.ceil(total / limit), limit },
    });
  } catch (err) { next(err); }
};

// ─── GET /api/commissions/summary ────────────────────────────
// Finance: Grouped summary by Main Agent for the payment queue
exports.getCommissionSummary = async (req, res, next) => {
  try {
    const summary = await Commission.aggregate([
      { $match: { status: COMMISSION_STATUSES.PENDING } },
      {
        $group: {
          _id: '$mainAgentId',
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 },
          oldestPending: { $min: '$createdAt' },
          currency: { $first: '$currency' },
        },
      },
      {
        $lookup: {
          from: 'mainagents',
          localField: '_id',
          foreignField: '_id',
          as: 'agent',
        },
      },
      { $unwind: '$agent' },
      {
        $project: {
          _id: 1,
          totalAmount: 1,
          count: 1,
          oldestPending: 1,
          currency: 1,
          'agent.contactPersonName': 1,
          'agent.companyName': 1,
          'agent.tier': 1,
          'agent.country': 1,
          'agent.bankDetails': 1,
          'agent.email': 1,
        },
      },
      { $sort: { oldestPending: 1 } },
    ]);

    res.json({ success: true, data: summary });
  } catch (err) { next(err); }
};

// ─── POST /api/commissions/:id/pay ────────────────────────────
// Finance Staff marks commission as paid
exports.markAsPaid = async (req, res, next) => {
  try {
    const commission = await Commission.findById(req.params.id);
    if (!commission) return res.status(404).json({ success: false, message: 'Commission not found.' });

    if (commission.status !== COMMISSION_STATUSES.PENDING) {
      return res.status(400).json({
        success: false,
        message: `Commission is already: ${commission.status}`,
      });
    }

    const proofData = req.uploadedFiles?.paymentProof;
    if (!proofData) {
      return res.status(400).json({
        success: false,
        message: 'Proof of payment is required before marking as paid.',
      });
    }

    commission.status = COMMISSION_STATUSES.PAID;
    commission.paymentProofUrl = proofData.url;
    commission.paymentProofKey = proofData.key;
    commission.paymentReference = req.body.paymentReference || null;
    commission.paidAt = new Date();
    commission.paidBy = req.user._id;
    commission.notes = req.body.notes || null;

    await commission.save();

    res.json({
      success: true,
      message: 'Commission marked as paid.',
      data: {
        commissionId: commission._id,
        status: commission.status,
        paidAt: commission.paidAt,
        amount: commission.amount,
      },
    });
  } catch (err) { next(err); }
};

// ─── GET /api/commissions/:id ─────────────────────────────────
exports.getCommission = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid commission ID.' });
    }

    const commission = await Commission.findById(req.params.id)
      .populate('applicationId')
      .populate('mainAgentId', 'contactPersonName companyName tier bankDetails email')
      .populate('paidBy', 'email')
      .lean({ virtuals: true });

    if (!commission) return res.status(404).json({ success: false, message: 'Commission not found.' });

    if (req.user.role === ROLES.MAIN_AGENT) {
      const mainAgent = await MainAgent.findOne({ userId: req.user._id }).select('_id');
      if (!mainAgent || commission.mainAgentId?._id.toString() !== mainAgent._id.toString()) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
    }

    res.json({ success: true, data: commission });
  } catch (err) { next(err); }
};
