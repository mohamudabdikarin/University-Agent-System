const nodemailer = require('nodemailer');

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const createTransport = () =>
  nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true' || process.env.SMTP_PORT === '465',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

const FROM = `"${process.env.SMTP_FROM_NAME || 'UAMS System'}" <${process.env.SMTP_FROM_EMAIL}>`;

// ─── Base HTML Template ──────────────────────────────────────
const baseEmailTemplate = (content) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700&display=swap');
    body { font-family: 'Plus Jakarta Sans', Arial, sans-serif; background: #f8f9ff; margin: 0; padding: 0; }
    .container { max-width: 580px; margin: 40px auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 24px rgba(11,28,48,0.08); }
    .header { background: linear-gradient(135deg, #0F172A, #00174b); padding: 32px 40px; }
    .header h1 { color: #fff; margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.02em; }
    .header p { color: #b4c5ff; margin: 6px 0 0; font-size: 13px; }
    .body { padding: 36px 40px; }
    .body p { color: #0b1c30; font-size: 15px; line-height: 1.7; margin: 0 0 16px; }
    .credential-box { background: #eff4ff; border-radius: 8px; padding: 20px 24px; margin: 20px 0; }
    .credential-box .label { font-size: 11px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 4px; }
    .credential-box .value { font-size: 16px; font-weight: 700; color: #0F172A; font-family: monospace; }
    .btn { display: inline-block; background: linear-gradient(135deg, #2563EB, #1d4ed8); color: #fff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; margin: 12px 0; }
    .footer { background: #f8f9ff; padding: 20px 40px; border-top: 1px solid #e5eeff; }
    .footer p { color: #64748b; font-size: 12px; margin: 0; }
    .gold-badge { display: inline-block; background: linear-gradient(135deg, #D4AF37, #B8960C); color: #fff; font-size: 11px; font-weight: 700; padding: 3px 10px; border-radius: 100px; text-transform: uppercase; letter-spacing: 0.06em; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🏛️ UAMS — University Agent Management</h1>
      <p>Authoritative. Effortless. Built for Excellence.</p>
    </div>
    <div class="body">${content}</div>
    <div class="footer">
      <p>This is an automated message from UAMS. Please do not reply to this email.</p>
    </div>
  </div>
</body>
</html>`;

// ─── Email Templates ─────────────────────────────────────────

/**
 * Welcome email sent to a newly approved Main Agent
 */
const sendMainAgentWelcomeEmail = async ({ to, agentName, email, tempPassword, tier }) => {
  const tierBadge = `<span class="gold-badge">${escapeHtml(tier)}</span>`;
  const content = `
    <p>Dear <strong>${escapeHtml(agentName)}</strong>,</p>
    <p>Your application to join the UAMS Agent Network has been <strong>approved</strong>. Welcome aboard! ${tierBadge}</p>
    <p>Below are your system login credentials. Please change your password upon first login.</p>
    <div class="credential-box">
      <div class="label">Email / Username</div>
      <div class="value">${escapeHtml(email)}</div>
    </div>
    <div class="credential-box">
      <div class="label">Temporary Password</div>
      <div class="value">${escapeHtml(tempPassword)}</div>
    </div>
    <a href="${process.env.CLIENT_URL}/login" class="btn">Login to UAMS Portal →</a>
    <p style="font-size:13px; color:#64748b;">Your MOU is now active. You can begin submitting student applications and declaring sub-agents from your dashboard.</p>
  `;
  const transporter = createTransport();
  await transporter.sendMail({
    from: FROM,
    to,
    subject: '🏛️ Welcome to UAMS — Your Agent Account is Approved',
    html: baseEmailTemplate(content),
  });
};

/**
 * Welcome email sent to a newly approved Sub-Agent (credentials provided by Main Agent)
 */
const sendSubAgentWelcomeEmail = async ({ to, agentName, email, tempPassword, mainAgentName }) => {
  const content = `
    <p>Dear <strong>${escapeHtml(agentName)}</strong>,</p>
    <p>You have been declared as a Sub-Agent under <strong>${escapeHtml(mainAgentName)}</strong> and your account has been approved by the UAMS Administration.</p>
    <p>Below are your login credentials:</p>
    <div class="credential-box">
      <div class="label">Email / Username</div>
      <div class="value">${escapeHtml(email)}</div>
    </div>
    <div class="credential-box">
      <div class="label">Temporary Password</div>
      <div class="value">${escapeHtml(tempPassword)}</div>
    </div>
    <a href="${process.env.CLIENT_URL}/login" class="btn">Login to UAMS Portal →</a>
    <p style="font-size:13px; color:#64748b;">As a Sub-Agent, you can submit student applications through your dashboard. All commissions are managed by your Main Agent.</p>
  `;
  const transporter = createTransport();
  await transporter.sendMail({
    from: FROM,
    to,
    subject: '🏛️ Welcome to UAMS — Sub-Agent Account Approved',
    html: baseEmailTemplate(content),
  });
};

/**
 * MOU expiry alert email
 */
const sendMOUExpiryAlert = async ({ to, agentName, mouExpiryDate, daysRemaining }) => {
  const content = `
    <p>Dear <strong>${escapeHtml(agentName)}</strong>,</p>
    <p>This is an automated reminder that your Memorandum of Understanding (MOU) with UAMS will expire in <strong>${escapeHtml(daysRemaining)} days</strong>.</p>
    <div class="credential-box">
      <div class="label">MOU Expiry Date</div>
      <div class="value">${new Date(mouExpiryDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
    </div>
    <p>Please contact your UAMS Account Manager immediately to arrange MOU renewal and avoid any disruption to your agent status.</p>
    <a href="${process.env.CLIENT_URL}/dashboard" class="btn">View Dashboard →</a>
  `;
  const transporter = createTransport();
  await transporter.sendMail({
    from: FROM,
    to,
    subject: `⚠️ MOU Expiry Alert — ${daysRemaining} Days Remaining`,
    html: baseEmailTemplate(content),
  });
};

/**
 * Application status update notification
 */
const sendApplicationStatusEmail = async ({ to, studentName, applicationId, newStatus }) => {
  const statusLabels = {
    submitted: 'Submitted',
    underReview: 'Under Review',
    documentsRequired: 'Documents Required',
    conditionalOffer: 'Conditional Offer',
    offered: '🎉 Offered',
    review: 'Under Review',
    offer: '🎉 Offer Received!',
    enrolled: '✅ Enrolled',
    rejected: 'Application Not Successful',
    withdrawn: 'Withdrawn',
  };
  const content = `
    <p>Dear Agent,</p>
    <p>The application for student <strong>${escapeHtml(studentName)}</strong> (Ref: <code>${escapeHtml(applicationId)}</code>) has been updated.</p>
    <div class="credential-box">
      <div class="label">New Status</div>
      <div class="value">${escapeHtml(statusLabels[newStatus] || newStatus)}</div>
    </div>
    <a href="${process.env.CLIENT_URL}/applications/${applicationId}" class="btn">View Application →</a>
  `;
  const transporter = createTransport();
  await transporter.sendMail({
    from: FROM,
    to,
    subject: `Application Update: ${studentName} — ${statusLabels[newStatus] || newStatus}`,
    html: baseEmailTemplate(content),
  });
};

const sendVerificationCodeEmail = async ({ to, code, purpose }) => {
  const purposeCopy = purpose === 'register'
    ? {
      subject: 'UAMS Registration Verification Code',
      intro: 'Use the following verification code to complete your UAMS registration.',
    }
    : {
      subject: 'UAMS Password Reset Verification Code',
      intro: 'Use the following verification code to reset your UAMS password.',
    };

  const content = `
    <p>Dear User,</p>
    <p>${purposeCopy.intro}</p>
    <div class="credential-box">
      <div class="label">Verification Code</div>
      <div class="value">${escapeHtml(code)}</div>
    </div>
    <p style="font-size:13px; color:#64748b;">This code will expire in 10 minutes. If you did not request this, you can ignore this email.</p>
  `;

  const transporter = createTransport();
  await transporter.sendMail({
    from: FROM,
    to,
    subject: purposeCopy.subject,
    html: baseEmailTemplate(content),
  });
};

module.exports = {
  sendMainAgentWelcomeEmail,
  sendSubAgentWelcomeEmail,
  sendMOUExpiryAlert,
  sendApplicationStatusEmail,
  sendVerificationCodeEmail,
};
