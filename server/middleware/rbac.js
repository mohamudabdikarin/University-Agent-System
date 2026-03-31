const { ROLES } = require('../config/constants');

// Super Admin has implicit access to everything — checked once here, everywhere
const isSuperAdmin = (user) => user?.role === ROLES.SUPER_ADMIN;

/**
 * RBAC role gate factory.
 *
 * Super Admin always bypasses role gates automatically.
 * Usage: authorizeRoles('universityAdmin', 'financeStaff')
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authenticated.' });
    }

    // Super Admin is omnipotent — always passes every role gate
    if (isSuperAdmin(req.user)) return next();

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: [${allowedRoles.join(', ')}]. Your role: ${req.user.role}`,
      });
    }

    next();
  };
};

/**
 * Data isolation middleware for agent-scoped routes.
 * Ensures a Main Agent can only access their own data.
 *
 * Bypass order (from most to least privileged):
 *   superAdmin → universityAdmin → financeStaff → (mainAgent / subAgent scoped)
 *
 * @param {string} resourceOwnerField - Field on req.body or req.params that holds the mainAgentId
 */
const enforceAgentIsolation = (resourceOwnerField = 'mainAgentId') => {
  return (req, res, next) => {
    // Super Admin and internal staff bypass data isolation entirely
    if (
      isSuperAdmin(req.user) ||
      [ROLES.UNIVERSITY_ADMIN, ROLES.FINANCE_STAFF].includes(req.user.role)
    ) {
      return next();
    }

    const requestedResourceOwner =
      req.params[resourceOwnerField] ||
      req.body[resourceOwnerField] ||
      req.query[resourceOwnerField];

    if (!requestedResourceOwner) {
      return next(); // Let the controller handle missing field errors
    }

    const userMainAgentRef = req.user.mainAgentRef?.toString();

    if (req.user.role === ROLES.MAIN_AGENT && requestedResourceOwner !== userMainAgentRef) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only access your own data.',
      });
    }

    if (req.user.role === ROLES.SUB_AGENT) {
      // Sub-agents: finer control handled at controller level
    }

    next();
  };
};

/**
 * Guard that blocks non-Super Admin users from the Super Admin section.
 * Place before any /api/super-admin/* routes.
 */
const superAdminOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }
  if (!isSuperAdmin(req.user)) {
    return res.status(403).json({
      success: false,
      message: 'Super Admin access required.',
    });
  }
  next();
};

/**
 * Middleware to auto-inject mainAgentId from authenticated user context
 * Used in application submission to automatically attribute the commission owner.
 */
const injectAgentContext = (req, res, next) => {
  if (req.user.role === ROLES.MAIN_AGENT) {
    req.body.mainAgentId = req.user.mainAgentRef?.toString();
    req.body.subAgentId = null;
  } else if (req.user.role === ROLES.SUB_AGENT) {
    req.body._submittedBySubAgent = true;
    req.body._subAgentUserId = req.user._id.toString();
  }
  next();
};

module.exports = { authorizeRoles, enforceAgentIsolation, injectAgentContext, superAdminOnly, isSuperAdmin };
