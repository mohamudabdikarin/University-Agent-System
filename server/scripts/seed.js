/**
 * UAMS — Admin Seed Script
 * Run: node scripts/seed.js
 *
 * Creates:
 *   1. University Admin user
 *   2. Finance Staff user
 *   3. One demo Main Agent (active, gold tier)
 *   4. One demo Sub-Agent linked to the above
 */

require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');
const crypto = require('crypto');

// ─── Load Models ─────────────────────────────────────────────
const User = require('../models/User');
const MainAgent = require('../models/MainAgent');
const SubAgent = require('../models/SubAgent');
const { ROLES, AGENT_TIERS, AGENT_STATUSES, SUB_AGENT_STATUSES } = require('../config/constants');

const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  throw new Error('MONGO_URI must be configured.');
}

const generatedPasswords = [];
const getSecret = (key) => {
  if (process.env[key]) return process.env[key];
  const generated = crypto.randomBytes(18).toString('base64url');
  generatedPasswords.push({ key, value: generated });
  return generated;
};

async function seed() {
  console.log('\n🌱  UAMS Seed Script Starting...\n');
  await mongoose.connect(MONGO_URI);
  console.log('✅  MongoDB connected');

  // ── 0. Super Admin (Platform Owner) ──────────────────────
  const superAdminEmail = process.env.SEED_SUPER_ADMIN_EMAIL || 'superadmin@uams.system';
  const superAdminPassword = getSecret('SEED_SUPER_ADMIN_PASSWORD');
  let superAdminUser = await User.findOne({ email: superAdminEmail });
  if (!superAdminUser) {
    superAdminUser = await User.create({
      email: superAdminEmail,
      passwordHash: superAdminPassword,
      role: ROLES.SUPER_ADMIN,
      isActive: true,
      mustChangePassword: false,
    });
    console.log(`✅  Super Admin:    ${superAdminEmail}  /  ${superAdminPassword}`);
  } else {
    console.log(`⚠️   Super Admin already exists: ${superAdminEmail}`);
  }

  // ── 1. University Admin ───────────────────────────────────
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@uams.edu';
  const adminPassword = getSecret('SEED_ADMIN_PASSWORD');
  let adminUser = await User.findOne({ email: adminEmail });
  if (!adminUser) {
    adminUser = await User.create({
      email: adminEmail,
      passwordHash: adminPassword,
      role: ROLES.UNIVERSITY_ADMIN,
      isActive: true,
      mustChangePassword: false,
    });
    console.log(`✅  Admin created:  ${adminEmail}  /  ${adminPassword}`);
  } else {
    console.log(`⚠️   Admin already exists: ${adminEmail}`);
  }

  // ── 2. Finance Staff ──────────────────────────────────────
  const financeEmail = process.env.SEED_FINANCE_EMAIL || 'finance@uams.edu';
  const financePassword = getSecret('SEED_FINANCE_PASSWORD');
  let financeUser = await User.findOne({ email: financeEmail });
  if (!financeUser) {
    financeUser = await User.create({
      email: financeEmail,
      passwordHash: financePassword,
      role: ROLES.FINANCE_STAFF,
      isActive: true,
      mustChangePassword: false,
    });
    console.log(`✅  Finance Staff:  ${financeEmail}  /  ${financePassword}`);
  } else {
    console.log(`⚠️   Finance user already exists: ${financeEmail}`);
  }

  // ── 3. Demo Main Agent (Gold, Active) ─────────────────────
  const mainAgentEmail = process.env.SEED_MAIN_AGENT_EMAIL || 'goldagency@demo.com';
  const mainAgentPassword = getSecret('SEED_MAIN_AGENT_PASSWORD');
  let mainAgentUser = await User.findOne({ email: mainAgentEmail });
  if (!mainAgentUser) {
    mainAgentUser = await User.create({
      email: mainAgentEmail,
      passwordHash: mainAgentPassword,
      role: ROLES.MAIN_AGENT,
      isActive: true,
      mustChangePassword: false,
    });

    const mainAgent = await MainAgent.create({
      userId: mainAgentUser._id,
      agentVariant: 'company',
      companyName: 'Gold Education Group Pte Ltd',
      contactPersonName: 'Zhang Wei',
      email: mainAgentEmail,
      phone: '+60-12-345-6789',
      country: 'Malaysia',
      city: 'Kuala Lumpur',
      tier: AGENT_TIERS.GOLD,
      commissionRate: 20,
      status: AGENT_STATUSES.ACTIVE,
      mouSignedDate: new Date('2024-01-15'),
      mouExpiryDate: new Date('2026-01-15'),
      approvedBy: adminUser._id,
      approvedAt: new Date(),
      bankDetails: {
        accountName: 'Gold Education Group Pte Ltd',
        bankName: 'Maybank',
        accountNumber: '1234-5678-9012',
        swiftCode: 'MBBEMYKL',
        bankCountry: 'Malaysia',
      },
    });

    mainAgentUser.mainAgentRef = mainAgent._id;
    await mainAgentUser.save();

    // ── 4. Demo Sub-Agent ───────────────────────────────────
    const subAgentEmail = process.env.SEED_SUB_AGENT_EMAIL || 'subagent@demo.com';
    const subAgentPassword = getSecret('SEED_SUB_AGENT_PASSWORD');
    let subAgentUser = await User.findOne({ email: subAgentEmail });
    if (!subAgentUser) {
      subAgentUser = await User.create({
        email: subAgentEmail,
        passwordHash: subAgentPassword,
        role: ROLES.SUB_AGENT,
        isActive: true,
        mustChangePassword: false,
      });

      const subAgent = await SubAgent.create({
        userId: subAgentUser._id,
        mainAgentId: mainAgent._id,
        fullName: 'Li Mei',
        email: subAgentEmail,
        phone: '+60-16-789-0123',
        country: 'Malaysia',
        city: 'Penang',
        status: SUB_AGENT_STATUSES.ACTIVE,
        declaredBy: mainAgentUser._id,
        approvedBy: adminUser._id,
        approvedAt: new Date(),
      });

      subAgentUser.subAgentRef = subAgent._id;
      await subAgentUser.save();

      console.log(`✅  Sub-Agent:      ${subAgentEmail}  /  ${subAgentPassword}`);
    }

    console.log(`✅  Main Agent:     ${mainAgentEmail}  /  ${mainAgentPassword}`);
  } else {
    console.log(`⚠️   Demo main agent already exists: ${mainAgentEmail}`);
  }

  console.log('\n─────────────────────────────────────────────────────────────────────');
  console.log('🏛️  UAMS Seed Complete! Login credentials:\n');
  console.log('  Role              Email                          Password');
  console.log('  ──────────────   ─────────────────────────────  ───────────────────────');
  console.log(`  Super Admin       ${superAdminEmail}`);
  console.log(`  University Admin  ${adminEmail}`);
  console.log(`  Finance Staff     ${financeEmail}`);
  console.log(`  Main Agent        ${mainAgentEmail}`);
  console.log(`  Sub-Agent         ${process.env.SEED_SUB_AGENT_EMAIL || 'subagent@demo.com'}`);
  if (generatedPasswords.length > 0) {
    console.log('─────────────────────────────────────────────────────────────────────');
    console.log('Generated passwords used (store securely):');
    generatedPasswords.forEach(({ key, value }) => {
      console.log(`  ${key}: ${value}`);
    });
  }
  console.log('─────────────────────────────────────────────────────────────────────\n');

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error('❌  Seed failed:', err);
  process.exit(1);
});
