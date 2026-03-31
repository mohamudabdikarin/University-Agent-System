const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/application.controller');
const { protect } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/rbac');
const { uploadTranscripts } = require('../middleware/upload');
const { ROLES } = require('../config/constants');

const adminOnly = authorizeRoles(ROLES.UNIVERSITY_ADMIN);
const agentAndAbove = authorizeRoles(ROLES.UNIVERSITY_ADMIN, ROLES.MAIN_AGENT, ROLES.SUB_AGENT);
const adminAndAgents = authorizeRoles(ROLES.UNIVERSITY_ADMIN, ROLES.FINANCE_STAFF, ROLES.MAIN_AGENT, ROLES.SUB_AGENT);

router.use(protect);

router.post('/', agentAndAbove, uploadTranscripts, ctrl.createApplication);
router.get('/', adminAndAgents, ctrl.listApplications);
router.get('/:id', adminAndAgents, ctrl.getApplication);
router.patch('/:id/status', adminOnly, ctrl.updateApplicationStatus);

module.exports = router;
