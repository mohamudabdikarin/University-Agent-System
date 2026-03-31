const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/dashboard.controller');
const { protect } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/rbac');
const { ROLES } = require('../config/constants');

const allPortalRoles = authorizeRoles(
  ROLES.UNIVERSITY_ADMIN,
  ROLES.FINANCE_STAFF,
  ROLES.MAIN_AGENT,
  ROLES.SUB_AGENT
);
const adminOnly = authorizeRoles(ROLES.UNIVERSITY_ADMIN);

router.use(protect);

router.get('/overview', allPortalRoles, ctrl.getOverview);
router.get('/geo', adminOnly, ctrl.getGeographicData);
router.get('/agent-performance', adminOnly, ctrl.getAgentPerformance);

module.exports = router;
