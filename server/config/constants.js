// ============================================================
// UAMS System-Wide Constants & Enums
// ============================================================

// ─── Roles — Ordered from highest to lowest privilege ────────
// superAdmin        → Full system access. Can manage admins, system config, audit logs.
// universityAdmin   → Manages agents, applications, commissions. Cannot manage other admins.
// financeStaff      → Read-only on agents/applications. Can mark commissions as paid.
// mainAgent         → Submits applications, declares sub-agents, views own commissions.
// subAgent          → Submits applications under parent main agent only.
const ROLES = {
  SUPER_ADMIN:      'superAdmin',       // ← Platform owner / IT administrator
  UNIVERSITY_ADMIN: 'universityAdmin',  // ← University staff
  FINANCE_STAFF:    'financeStaff',     // ← University finance team
  MAIN_AGENT:       'mainAgent',        // ← Partner agency / individual
  SUB_AGENT:        'subAgent',         // ← Declared by Main Agent, approved by Admin
};

// Capabilities exclusive to Super Admin (beyond universityAdmin)
const SUPER_ADMIN_CAPABILITIES = [
  'manage_admin_users',      // Create, suspend, delete university admin accounts
  'system_settings',         // Configure commission base fees, MOU thresholds
  'audit_logs',              // Full action audit trail access
  'impersonate_users',       // Debug sessions as any role (read-only)
  'bulk_operations',         // Bulk approve/reject/export
  'delete_records',          // Hard delete (soft delete only for other roles)
];

const AGENT_VARIANTS = {
  INDIVIDUAL: 'individual',
  COMPANY: 'company',
};

const AGENT_TIERS = {
  BRONZE: 'bronze',
  SILVER: 'silver',
  GOLD: 'gold',
};

// Commission rates per tier (percentage)
const COMMISSION_RATES = {
  bronze: 10,
  silver: 15,
  gold: 20,
};

const AGENT_STATUSES = {
  PENDING_REVIEW: 'pendingReview',
  PENDING_DOCUMENTS: 'pendingDocuments',
  PENDING_APPROVAL: 'pendingApproval',
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  MOU_EXPIRED: 'mouExpired',
  TERMINATED: 'terminated',
  REJECTED: 'rejected',
};

const SUB_AGENT_STATUSES = {
  PENDING_APPROVAL: 'pendingApproval',
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  REJECTED: 'rejected',
  REMOVED: 'removed',
};

const APPLICATION_STATUSES = {
  SUBMITTED: 'submitted',
  UNDER_REVIEW: 'underReview',
  DOCUMENTS_REQUIRED: 'documentsRequired',
  CONDITIONAL_OFFER: 'conditionalOffer',
  OFFERED: 'offered',
  REVIEW: 'review',
  OFFER: 'offer',
  ENROLLED: 'enrolled',
  REJECTED: 'rejected',
  WITHDRAWN: 'withdrawn',
};

// Valid status transitions — enforced at controller level
const APPLICATION_STATUS_TRANSITIONS = {
  submitted: ['underReview', 'review', 'rejected', 'withdrawn'],
  underReview: ['documentsRequired', 'conditionalOffer', 'offered', 'enrolled', 'rejected', 'withdrawn'],
  review: ['documentsRequired', 'conditionalOffer', 'offered', 'offer', 'enrolled', 'rejected', 'withdrawn'],
  documentsRequired: ['underReview', 'review', 'conditionalOffer', 'offered', 'rejected', 'withdrawn'],
  conditionalOffer: ['offered', 'enrolled', 'rejected', 'withdrawn'],
  offered: ['enrolled', 'rejected', 'withdrawn'],
  offer: ['enrolled', 'rejected', 'withdrawn'],
  enrolled: [],     // Terminal state
  rejected: [],     // Terminal state
  withdrawn: [],    // Terminal state
};

const COMMISSION_STATUSES = {
  PENDING: 'pending',
  PAID: 'paid',
  CANCELLED: 'cancelled',
};

// MOU alert thresholds in days
const MOU_ALERT_THRESHOLDS = [90, 60, 30];

// File upload limits
const FILE_LIMITS = {
  MAX_FILE_SIZE_MB: 10,
  MAX_FILE_SIZE_BYTES: 10 * 1024 * 1024,
  ALLOWED_MIME_TYPES: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
  ALLOWED_EXTENSIONS: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'],
};

const CURRENCIES = {
  USD: 'USD',
  CNY: 'CNY',
  MYR: 'MYR',
};

module.exports = {
  ROLES,
  SUPER_ADMIN_CAPABILITIES,
  AGENT_VARIANTS,
  AGENT_TIERS,
  COMMISSION_RATES,
  AGENT_STATUSES,
  SUB_AGENT_STATUSES,
  APPLICATION_STATUSES,
  APPLICATION_STATUS_TRANSITIONS,
  COMMISSION_STATUSES,
  MOU_ALERT_THRESHOLDS,
  FILE_LIMITS,
  CURRENCIES,
};
