const SubAgent = require('../models/SubAgent');
const MainAgent = require('../models/MainAgent');
const User = require('../models/User');
const { SUB_AGENT_STATUSES, ROLES } = require('../config/constants');
const { sendSubAgentWelcomeEmail } = require('../utils/email');
const { v4: uuidv4 } = require('uuid');

// ─── POST /api/agents/sub/declare ────────────────────────────
// Main Agent declares a new sub-agent
exports.declareSubAgent = async (req, res, next) => {
  try {
    const { fullName, email, phone, country, city, identityNumber, roleDescription } = req.body;

    if (!fullName || !email || !identityNumber) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email, and identity number are required.',
      });
    }

    // Ensure operator is a Main Agent with active status
    const mainAgent = await MainAgent.findOne({ userId: req.user._id });
    if (!mainAgent || mainAgent.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Only active Main Agents can declare sub-agents.',
      });
    }

    // Check if email already in use
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'A user with this email already exists.' });
    }

    const idDocData = req.uploadedFiles?.idDoc || null;
    if (!idDocData) {
      return res.status(400).json({
        success: false,
        message: 'Identity document is required.',
      });
    }

    const normalizedIdentity = identityNumber.trim().toUpperCase();
    const duplicate = await SubAgent.findOne({
      mainAgentId: mainAgent._id,
      identityNumber: normalizedIdentity,
      status: { $ne: SUB_AGENT_STATUSES.REMOVED },
    }).select('_id status');
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'This identity number has already been declared under your agency.',
      });
    }

    // Create placeholder user (inactive until admin approval)
    const tempPassword = uuidv4().slice(0, 10).toUpperCase();
    const user = new User({
      email,
      passwordHash: tempPassword,
      role: ROLES.SUB_AGENT,
      isActive: false,
      mustChangePassword: true,
    });
    await user.save();

    const subAgent = new SubAgent({
      userId: user._id,
      mainAgentId: mainAgent._id,
      fullName,
      email,
      phone,
      identityNumber: normalizedIdentity,
      roleDescription,
      country,
      city,
      idDocUrl: idDocData?.url || null,
      idDocKey: idDocData?.key || null,
      declaredBy: req.user._id,
      status: SUB_AGENT_STATUSES.PENDING_APPROVAL,
    });
    await subAgent.save();

    // Link sub-agent ref to user
    user.subAgentRef = subAgent._id;
    await user.save();

    res.status(201).json({
      success: true,
      message: 'Sub-Agent declared successfully. Pending Admin approval.',
      data: { subAgentId: subAgent._id, subAgentCode: subAgent.subAgentId },
    });
  } catch (err) { next(err); }
};

// ─── GET /api/agents/sub ─────────────────────────────────────
exports.listSubAgents = async (req, res, next) => {
  try {
    let filter = {};

    if (req.user.role === ROLES.MAIN_AGENT) {
      const mainAgent = await MainAgent.findOne({ userId: req.user._id }).select('_id');
      if (!mainAgent) return res.status(404).json({ success: false, message: 'Main Agent profile not found.' });
      filter.mainAgentId = mainAgent._id;
    } else if (req.query.mainAgentId) {
      filter.mainAgentId = req.query.mainAgentId;
    }

    if (req.query.status) filter.status = req.query.status;

    const subAgents = await SubAgent.find(filter)
      .populate('userId', 'email isActive lastLogin')
      .populate('mainAgentId', 'contactPersonName companyName tier')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: subAgents, total: subAgents.length });
  } catch (err) { next(err); }
};

// ─── PATCH /api/agents/sub/:id/approve ───────────────────────
exports.approveSubAgent = async (req, res, next) => {
  try {
    const subAgent = await SubAgent.findById(req.params.id)
      .populate('mainAgentId', 'contactPersonName companyName email displayName')
      .populate('userId');

    if (!subAgent) return res.status(404).json({ success: false, message: 'Sub-Agent not found.' });

    if (subAgent.status !== SUB_AGENT_STATUSES.PENDING_APPROVAL) {
      return res.status(400).json({
        success: false,
        message: `Cannot approve a sub-agent with status: ${subAgent.status}`,
      });
    }

    const tempPassword = uuidv4().slice(0, 10).toUpperCase();

    subAgent.status = SUB_AGENT_STATUSES.ACTIVE;
    subAgent.approvedBy = req.user._id;
    subAgent.approvedAt = new Date();
    await subAgent.save();

    // Activate user account
    const user = subAgent.userId;
    user.isActive = true;
    user.passwordHash = tempPassword;
    user.mustChangePassword = true;
    await user.save();

    // Welcome email
    try {
      await sendSubAgentWelcomeEmail({
        to: subAgent.email,
        agentName: subAgent.fullName,
        email: subAgent.email,
        tempPassword,
        mainAgentName: subAgent.mainAgentId?.contactPersonName || subAgent.mainAgentId?.companyName || 'Main Agent',
      });
    } catch (emailErr) {
      console.error('[EMAIL ERROR]', emailErr.message);
    }

    res.json({
      success: true,
      message: `Sub-Agent approved. Welcome email sent to ${subAgent.email}.`,
      data: { subAgentId: subAgent._id, status: subAgent.status },
    });
  } catch (err) { next(err); }
};

// ─── PATCH /api/agents/sub/:id/reject ────────────────────────
exports.rejectSubAgent = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const subAgent = await SubAgent.findById(req.params.id).populate('userId');
    if (!subAgent) return res.status(404).json({ success: false, message: 'Sub-Agent not found.' });

    subAgent.status = SUB_AGENT_STATUSES.REJECTED;
    subAgent.rejectionReason = reason || 'Application rejected by administrator.';
    await subAgent.save();

    // Deactivate user
    await User.findByIdAndUpdate(subAgent.userId._id, { isActive: false });

    res.json({ success: true, message: 'Sub-Agent rejected.', data: { subAgentId: subAgent._id } });
  } catch (err) { next(err); }
};

// ─── PATCH /api/agents/sub/:id/status ────────────────────────
exports.updateSubAgentStatus = async (req, res, next) => {
  try {
    const { status, reason } = req.body;
    const allowedStatuses = [
      SUB_AGENT_STATUSES.ACTIVE,
      SUB_AGENT_STATUSES.SUSPENDED,
      SUB_AGENT_STATUSES.REMOVED,
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed: [${allowedStatuses.join(', ')}]`,
      });
    }

    const subAgent = await SubAgent.findById(req.params.id).populate('userId');
    if (!subAgent) return res.status(404).json({ success: false, message: 'Sub-Agent not found.' });

    subAgent.status = status;
    if (reason) subAgent.adminNotes = reason;
    await subAgent.save();

    if (status === SUB_AGENT_STATUSES.ACTIVE) {
      subAgent.userId.isActive = true;
    } else {
      subAgent.userId.isActive = false;
    }
    await subAgent.userId.save();

    res.json({
      success: true,
      message: `Sub-Agent status updated to ${status}.`,
      data: { subAgentId: subAgent._id, status: subAgent.status },
    });
  } catch (err) { next(err); }
};

// ─── PUT /api/agents/sub/me/profile ──────────────────────────
exports.updateMySubAgentProfile = async (req, res, next) => {
  try {
    const subAgent = await SubAgent.findOne({ userId: req.user._id });
    if (!subAgent) return res.status(404).json({ success: false, message: 'Sub-Agent profile not found.' });

    const allowedUpdates = ['fullName', 'phone', 'city', 'country'];
    allowedUpdates.forEach((field) => {
      if (req.body[field] !== undefined) subAgent[field] = req.body[field];
    });

    await subAgent.save();
    res.json({ success: true, message: 'Profile updated successfully.', data: subAgent });
  } catch (err) { next(err); }
};

// ─── GET /api/agents/sub/:id ─────────────────────────────────
exports.getSubAgent = async (req, res, next) => {
  try {
    const subAgent = await SubAgent.findById(req.params.id)
      .populate('userId', 'email isActive lastLogin')
      .populate('mainAgentId', 'contactPersonName companyName tier country')
      .populate('approvedBy', 'email')
      .lean();

    if (!subAgent) return res.status(404).json({ success: false, message: 'Sub-Agent not found.' });

    // Enforce isolation for main agents
    if (req.user.role === ROLES.MAIN_AGENT) {
      const mainAgent = await MainAgent.findOne({ userId: req.user._id });
      if (subAgent.mainAgentId._id.toString() !== mainAgent._id.toString()) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
    }

    res.json({ success: true, data: subAgent });
  } catch (err) { next(err); }
};
