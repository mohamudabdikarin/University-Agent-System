const MainAgent = require('../models/MainAgent');
const SubAgent = require('../models/SubAgent');
const User = require('../models/User');
const Application = require('../models/Application');
const Commission = require('../models/Commission');
const { AGENT_STATUSES, ROLES } = require('../config/constants');
const { sendMainAgentWelcomeEmail } = require('../utils/email');
const { v4: uuidv4 } = require('uuid');
const { escapeRegex, parsePositiveInt, isValidObjectId } = require('../utils/security');

// Utility: Build filter query from query params
const buildAgentFilter = (query) => {
  const filter = {};
  const safeSearch = typeof query.search === 'string' ? query.search.trim().slice(0, 120) : '';
  const safeCountry = typeof query.country === 'string' ? query.country.trim().slice(0, 80) : '';
  if (query.status) filter.status = query.status;
  if (safeCountry) filter.country = new RegExp(escapeRegex(safeCountry), 'i');
  if (query.tier) filter.tier = query.tier;
  if (safeSearch) {
    filter.$or = [
      { contactPersonName: new RegExp(escapeRegex(safeSearch), 'i') },
      { companyName: new RegExp(escapeRegex(safeSearch), 'i') },
      { email: new RegExp(escapeRegex(safeSearch), 'i') },
    ];
  }
  return filter;
};

// ─── GET /api/agents/main ─────────────────────────────────────
// Admin: list all agents with pagination + filters
exports.listMainAgents = async (req, res, next) => {
  try {
    const page = parsePositiveInt(req.query.page, 1, 5000);
    const limit = parsePositiveInt(req.query.limit, 20, 100);
    const skip = (page - 1) * limit;
    const filter = buildAgentFilter(req.query);

    if (req.user.role === ROLES.MAIN_AGENT) {
      const mine = await MainAgent.findOne({ userId: req.user._id })
        .populate('userId', 'email isActive lastLogin')
        .lean({ virtuals: true });
      return res.json({
        success: true,
        data: mine ? [mine] : [],
        pagination: {
          total: mine ? 1 : 0,
          page: 1,
          pages: 1,
          limit: 20,
        },
      });
    }

    const allowedSortFields = ['createdAt', 'updatedAt', 'companyName', 'contactPersonName', 'country', 'tier', 'status'];
    const sortField = allowedSortFields.includes(req.query.sortBy) ? req.query.sortBy : 'createdAt';
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

    const [agents, total] = await Promise.all([
      MainAgent.find(filter)
        .populate('userId', 'email isActive lastLogin')
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean({ virtuals: true }),
      MainAgent.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: agents,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit),
        limit,
      },
    });
  } catch (err) { next(err); }
};

// ─── GET /api/agents/main/:id ─────────────────────────────────
exports.getMainAgent = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid agent ID.' });
    }

    const agent = await MainAgent.findById(req.params.id)
      .populate('userId', 'email isActive lastLogin mustChangePassword')
      .populate('approvedBy', 'email')
      .lean({ virtuals: true });

    if (!agent) return res.status(404).json({ success: false, message: 'Agent not found.' });

    if (req.user.role === ROLES.MAIN_AGENT && agent.userId?._id?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    // Get linked sub-agents
    const subAgents = await SubAgent.find({ mainAgentId: agent._id })
      .populate('userId', 'email isActive')
      .lean();

    // Stats
    const [appCount, commissionTotal] = await Promise.all([
      Application.countDocuments({ mainAgentId: agent._id }),
      Commission.aggregate([
        { $match: { mainAgentId: agent._id, status: 'paid' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
    ]);

    res.json({
      success: true,
      data: {
        ...agent,
        subAgents,
        stats: {
          totalApplications: appCount,
          totalCommissionPaid: commissionTotal[0]?.total || 0,
        },
      },
    });
  } catch (err) { next(err); }
};

// ─── PATCH /api/agents/main/:id/approve ──────────────────────
exports.approveMainAgent = async (req, res, next) => {
  try {
    const agent = await MainAgent.findById(req.params.id).populate('userId');

    if (!agent) return res.status(404).json({ success: false, message: 'Agent not found.' });

    if (![AGENT_STATUSES.PENDING_REVIEW, AGENT_STATUSES.PENDING_APPROVAL, AGENT_STATUSES.PENDING_DOCUMENTS].includes(agent.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot approve an agent with status: ${agent.status}`,
      });
    }

    const { tier } = req.body;
    if (tier) agent.tier = tier;

    agent.status = AGENT_STATUSES.ACTIVE;
    agent.approvedBy = req.user._id;
    agent.approvedAt = new Date();
    await agent.save();

    // Activate user account
    const tempPassword = uuidv4().slice(0, 10).toUpperCase();
    const user = agent.userId;
    user.isActive = true;
    user.passwordHash = tempPassword;
    user.mustChangePassword = true;
    await user.save();

    // Send welcome email
    try {
      await sendMainAgentWelcomeEmail({
        to: agent.email,
        agentName: agent.displayName || agent.contactPersonName,
        email: agent.email,
        tempPassword,
        tier: agent.tier,
      });
    } catch (emailErr) {
      console.error('[EMAIL ERROR]', emailErr.message);
      // Non-fatal — continue
    }

    res.json({
      success: true,
      message: `Agent approved successfully. Welcome email sent to ${agent.email}.`,
      data: { agentId: agent._id, status: agent.status },
    });
  } catch (err) { next(err); }
};

// ─── PATCH /api/agents/main/:id/status ───────────────────────
exports.updateMainAgentStatus = async (req, res, next) => {
  try {
    const { status, notes } = req.body;
    const validTransitions = [
      AGENT_STATUSES.ACTIVE,
      AGENT_STATUSES.SUSPENDED,
      AGENT_STATUSES.MOU_EXPIRED,
      AGENT_STATUSES.TERMINATED,
      AGENT_STATUSES.REJECTED,
      AGENT_STATUSES.PENDING_DOCUMENTS,
    ];

    if (!validTransitions.includes(status)) {
      return res.status(400).json({ success: false, message: `Invalid status: ${status}` });
    }

    const agent = await MainAgent.findById(req.params.id);
    if (!agent) return res.status(404).json({ success: false, message: 'Agent not found.' });

    const prevStatus = agent.status;
    agent.status = status;
    if (notes) agent.adminNotes = notes;
    await agent.save(); // Post-save hook will cascade to sub-agents

    res.json({
      success: true,
      message: `Agent status updated from ${prevStatus} → ${status}. Sub-agents cascaded.`,
      data: { agentId: agent._id, status: agent.status },
    });
  } catch (err) { next(err); }
};

// ─── PUT /api/agents/main/:id ─────────────────────────────────
// Agent updates own profile
exports.updateMainAgent = async (req, res, next) => {
  try {
    const agent = await MainAgent.findById(req.params.id);
    if (!agent) return res.status(404).json({ success: false, message: 'Agent not found.' });

    // Non-admins can only edit their own record
    if (req.user.role !== ROLES.UNIVERSITY_ADMIN) {
      if (agent.userId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
    }

    const allowedUpdates = ['phone', 'city', 'address', 'bankDetails', 'contactPersonName'];
    allowedUpdates.forEach((field) => {
      if (req.body[field] !== undefined) agent[field] = req.body[field];
    });

    // Handle document updates
    if (req.uploadedFiles?.mouDoc) {
      agent.mouDocUrl = req.uploadedFiles.mouDoc.url;
      agent.mouDocKey = req.uploadedFiles.mouDoc.key;
    }

    await agent.save();
    res.json({ success: true, message: 'Profile updated.', data: agent });
  } catch (err) { next(err); }
};

// ─── GET /api/agents/main/me ──────────────────────────────────
exports.getMyProfile = async (req, res, next) => {
  try {
    const agent = await MainAgent.findOne({ userId: req.user._id })
      .lean({ virtuals: true });

    if (!agent) return res.status(404).json({ success: false, message: 'Agent profile not found.' });

    res.json({ success: true, data: agent });
  } catch (err) { next(err); }
};
