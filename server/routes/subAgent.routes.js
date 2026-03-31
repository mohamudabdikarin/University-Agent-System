const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/subAgent.controller');
const { protect } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/rbac');
const { uploadSubAgentId } = require('../middleware/upload');
const { ROLES } = require('../config/constants');

const adminOnly = authorizeRoles(ROLES.UNIVERSITY_ADMIN);
const mainAgentOrAdmin = authorizeRoles(ROLES.UNIVERSITY_ADMIN, ROLES.MAIN_AGENT);
const subAgentOnly = authorizeRoles(ROLES.SUB_AGENT);

router.use(protect);

router.post('/declare', authorizeRoles(ROLES.MAIN_AGENT), uploadSubAgentId, ctrl.declareSubAgent);
router.get('/', mainAgentOrAdmin, ctrl.listSubAgents);
router.put('/me/profile', subAgentOnly, ctrl.updateMySubAgentProfile);
router.get('/:id', mainAgentOrAdmin, ctrl.getSubAgent);
router.patch('/:id/approve', adminOnly, ctrl.approveSubAgent);
router.patch('/:id/reject', adminOnly, ctrl.rejectSubAgent);
router.patch('/:id/status', adminOnly, ctrl.updateSubAgentStatus);

module.exports = router;
