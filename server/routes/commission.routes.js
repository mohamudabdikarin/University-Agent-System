const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/commission.controller');
const { protect } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/rbac');
const { uploadPaymentProof } = require('../middleware/upload');
const { ROLES } = require('../config/constants');

const financeAndAdmin = authorizeRoles(ROLES.UNIVERSITY_ADMIN, ROLES.FINANCE_STAFF);
const allInternal = authorizeRoles(ROLES.UNIVERSITY_ADMIN, ROLES.FINANCE_STAFF, ROLES.MAIN_AGENT);

router.use(protect);

router.get('/', allInternal, ctrl.listCommissions);
router.get('/summary', financeAndAdmin, ctrl.getCommissionSummary);
router.get('/:id', allInternal, ctrl.getCommission);
router.post('/:id/pay', financeAndAdmin, uploadPaymentProof, ctrl.markAsPaid);

module.exports = router;
