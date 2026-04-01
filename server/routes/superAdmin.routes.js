const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/superAdmin.controller');
const { protect } = require('../middleware/auth');
const { superAdminOnly } = require('../middleware/rbac');

// All Super Admin routes require: valid JWT + superAdmin role
router.use(protect, superAdminOnly);

// ─── Internal User Management ──────────────────────────────────
router.get('/users',               ctrl.listAdminUsers);
router.post('/users',              ctrl.createAdminUser);
router.patch('/users/:id',         ctrl.updateAdminUser);
router.patch('/users/:id/status',  ctrl.updateAdminUserStatus);
router.delete('/users/:id',        ctrl.deleteAdminUser);

// ─── Audit & System ────────────────────────────────────────────
router.get('/audit',               ctrl.getAuditLog);
router.get('/system-stats',        ctrl.getSystemStats);

module.exports = router;
