const User = require('../models/User');
const MainAgent = require('../models/MainAgent');
const SubAgent = require('../models/SubAgent');
const { ROLES } = require('../config/constants');

const emailRegex = /^\S+@\S+\.\S+$/;
const isStrongPassword = (value) =>
  typeof value === 'string' &&
  value.length >= 12 &&
  /[A-Z]/.test(value) &&
  /[a-z]/.test(value) &&
  /[0-9]/.test(value) &&
  /[^A-Za-z0-9]/.test(value);

// ─── GET /api/super-admin/users ────────────────────────────────
// List all internal users (admins + finance staff)
exports.listAdminUsers = async (req, res, next) => {
  try {
    const users = await User.find({
      role: { $in: [ROLES.SUPER_ADMIN, ROLES.UNIVERSITY_ADMIN, ROLES.FINANCE_STAFF] },
    })
      .select('-passwordHash -refreshTokens')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: users, total: users.length });
  } catch (err) { next(err); }
};

// ─── POST /api/super-admin/users ───────────────────────────────
// Create a new University Admin or Finance Staff account
exports.createAdminUser = async (req, res, next) => {
  try {
    const { email, password, role } = req.body;

    const allowedRoles = [ROLES.UNIVERSITY_ADMIN, ROLES.FINANCE_STAFF];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role. Can only create: [${allowedRoles.join(', ')}]`,
      });
    }

    if (!emailRegex.test(String(email || '').trim())) {
      return res.status(400).json({ success: false, message: 'Invalid email address.' });
    }
    if (!isStrongPassword(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 12 characters and include upper, lower, number, and symbol.',
      });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'A user with this email already exists.' });
    }

    const user = await User.create({
      email,
      passwordHash: password,
      role,
      isActive: true,
      mustChangePassword: true, // Force password change on first login
    });

    res.status(201).json({
      success: true,
      message: `${role} account created. The user must change their password on first login.`,
      data: { _id: user._id, email: user.email, role: user.role },
    });
  } catch (err) { next(err); }
};

exports.updateAdminUser = async (req, res, next) => {
  try {
    const { email, role } = req.body;
    const allowedRoles = [ROLES.UNIVERSITY_ADMIN, ROLES.FINANCE_STAFF];

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    if (user.role === ROLES.SUPER_ADMIN) {
      return res.status(403).json({ success: false, message: 'Cannot edit a Super Admin account.' });
    }

    if (!email && !role) {
      return res.status(400).json({ success: false, message: 'Nothing to update.' });
    }

    if (role) {
      if (!allowedRoles.includes(role)) {
        return res.status(400).json({
          success: false,
          message: `Invalid role. Can only assign: [${allowedRoles.join(', ')}]`,
        });
      }
      user.role = role;
    }

    if (email) {
      const normalizedEmail = email.toLowerCase();
      if (!emailRegex.test(normalizedEmail)) {
        return res.status(400).json({ success: false, message: 'Invalid email address.' });
      }
      const existing = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } });
      if (existing) {
        return res.status(409).json({ success: false, message: 'A user with this email already exists.' });
      }
      user.email = normalizedEmail;
    }

    await user.save();

    res.json({
      success: true,
      message: 'User updated successfully.',
      data: { _id: user._id, email: user.email, role: user.role, isActive: user.isActive },
    });
  } catch (err) { next(err); }
};

// ─── PATCH /api/super-admin/users/:id/status ───────────────────
// Activate or suspend an internal user (cannot affect Super Admin accounts)
exports.updateAdminUserStatus = async (req, res, next) => {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ success: false, message: 'isActive must be boolean.' });
    }
    const user = await User.findById(req.params.id);

    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    if (user.role === ROLES.SUPER_ADMIN) {
      return res.status(403).json({
        success: false,
        message: 'Cannot modify another Super Admin account.',
      });
    }

    user.isActive = isActive;
    await user.save();

    res.json({
      success: true,
      message: `User ${isActive ? 'activated' : 'suspended'} successfully.`,
      data: { _id: user._id, email: user.email, isActive: user.isActive },
    });
  } catch (err) { next(err); }
};

// ─── DELETE /api/super-admin/users/:id ─────────────────────────
// Hard-delete an admin user (Super Admin only action)
exports.deleteAdminUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (user.role === ROLES.SUPER_ADMIN) {
      return res.status(403).json({ success: false, message: 'Cannot delete a Super Admin account.' });
    }
    if ([ROLES.MAIN_AGENT, ROLES.SUB_AGENT].includes(user.role)) {
      return res.status(400).json({
        success: false,
        message: 'Use the agent termination flow. Agent user accounts cannot be hard-deleted.',
      });
    }

    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Admin user deleted permanently.' });
  } catch (err) { next(err); }
};

// ─── GET /api/super-admin/audit ────────────────────────────────
// Audit log: recent status changes across all applications + agent approvals
exports.getAuditLog = async (req, res, next) => {
  try {
    const Application = require('../models/Application');
    const limit = parseInt(req.query.limit) || 50;

    // Applications with status changes in history
    const recentApps = await Application.find({
      'statusHistory.1': { $exists: true }, // Has at least 2 status entries
    })
      .populate('statusHistory.changedBy', 'email role')
      .populate('mainAgentId', 'contactPersonName companyName')
      .select('referenceNumber student.fullName status statusHistory mainAgentId')
      .sort({ updatedAt: -1 })
      .limit(limit)
      .lean();

    // Flatten to individual audit entries
    const entries = [];
    for (const app of recentApps) {
      for (const entry of app.statusHistory || []) {
        entries.push({
          type: 'application_status',
          resourceId: app._id,
          reference: app.referenceNumber,
          subject: app.student?.fullName,
          action: `Status → ${entry.status}`,
          performedBy: entry.changedBy?.email || 'System',
          performedAt: entry.changedAt,
          notes: entry.notes,
          agent: app.mainAgentId?.companyName || app.mainAgentId?.contactPersonName,
        });
      }
    }

    // Sort all entries by most recent first
    entries.sort((a, b) => new Date(b.performedAt) - new Date(a.performedAt));

    res.json({
      success: true,
      data: entries.slice(0, limit),
      total: entries.length,
    });
  } catch (err) { next(err); }
};

// ─── GET /api/super-admin/system-stats ─────────────────────────
// High-level system statistics (unique to Super Admin view)
exports.getSystemStats = async (req, res, next) => {
  try {
    const Application = require('../models/Application');
    const Commission = require('../models/Commission');

    const [
      totalUsers,
      adminUsers,
      totalMainAgents,
      totalSubAgents,
      totalApplications,
      totalEnrolled,
      pendingCommissionsAgg,
      paidCommissionsAgg,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: { $in: [ROLES.UNIVERSITY_ADMIN, ROLES.FINANCE_STAFF] } }),
      MainAgent.countDocuments(),
      SubAgent.countDocuments(),
      Application.countDocuments(),
      Application.countDocuments({ status: 'enrolled' }),
      Commission.aggregate([{ $match: { status: 'pending' } }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]),
      Commission.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]),
    ]);

    res.json({
      success: true,
      data: {
        users: { total: totalUsers, internal: adminUsers, agents: totalMainAgents + totalSubAgents },
        agents: { main: totalMainAgents, sub: totalSubAgents },
        applications: {
          total: totalApplications,
          enrolled: totalEnrolled,
          conversionRate: totalApplications > 0 ? ((totalEnrolled / totalApplications) * 100).toFixed(1) : '0',
        },
        commissions: {
          pending: { count: pendingCommissionsAgg[0]?.count || 0, totalUSD: pendingCommissionsAgg[0]?.total || 0 },
          paid: { count: paidCommissionsAgg[0]?.count || 0, totalUSD: paidCommissionsAgg[0]?.total || 0 },
        },
      },
    });
  } catch (err) { next(err); }
};
