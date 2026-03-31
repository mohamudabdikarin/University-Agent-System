const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/mainAgent.controller');
const { protect } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/rbac');
const { uploadAgentDocuments } = require('../middleware/upload');
const { ROLES } = require('../config/constants');

const adminOnly = authorizeRoles(ROLES.UNIVERSITY_ADMIN);
const agentOrAdmin = authorizeRoles(ROLES.UNIVERSITY_ADMIN, ROLES.MAIN_AGENT);

router.use(protect);

router.get('/', agentOrAdmin, ctrl.listMainAgents);
router.get('/me', agentOrAdmin, ctrl.getMyProfile);
router.get('/:id', agentOrAdmin, ctrl.getMainAgent);
router.put('/:id', agentOrAdmin, uploadAgentDocuments, ctrl.updateMainAgent);
router.patch('/:id/approve', adminOnly, ctrl.approveMainAgent);
router.patch('/:id/status', adminOnly, ctrl.updateMainAgentStatus);

module.exports = router;
