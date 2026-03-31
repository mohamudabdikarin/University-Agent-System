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
const bcrypt = require('bcryptjs');

// ─── Load Models ─────────────────────────────────────────────
const User = require('../models/User');
const MainAgent = require('../models/MainAgent');
const SubAgent = require('../models/SubAgent');
const { ROLES, AGENT_TIERS, AGENT_STATUSES, SUB_AGENT_STATUSES } = require('../config/constants');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/uams';

async function seed() {
  console.log('\n🌱  UAMS Seed Script Starting...\n');
  await mongoose.connect(MONGO_URI);
  console.log('✅  MongoDB connected');

  // ── 0. Super Admin (Platform Owner) ──────────────────────
  const superAdminEmail = 'superadmin@uams.system';
  let superAdminUser = await User.findOne({ email: superAdminEmail });
  if (!superAdminUser) {
    superAdminUser = await User.create({
      email: superAdminEmail,
      passwordHash: 'SuperAdmin@UAMS2024!',
      role: ROLES.SUPER_ADMIN,
      isActive: true,
      mustChangePassword: false,
    });
    console.log(`✅  Super Admin:    ${superAdminEmail}  /  SuperAdmin@UAMS2024!`);
  } else {
    console.log(`⚠️   Super Admin already exists: ${superAdminEmail}`);
  }

  // ── 1. University Admin ───────────────────────────────────
  const adminEmail = 'admin@uams.edu';
  let adminUser = await User.findOne({ email: adminEmail });
  if (!adminUser) {
    adminUser = await User.create({
      email: adminEmail,
      passwordHash: 'Admin@UAMS2024!',
      role: ROLES.UNIVERSITY_ADMIN,
      isActive: true,
      mustChangePassword: false,
    });
    console.log(`✅  Admin created:  ${adminEmail}  /  Admin@UAMS2024!`);
  } else {
    console.log(`⚠️   Admin already exists: ${adminEmail}`);
  }

  // ── 2. Finance Staff ──────────────────────────────────────
  const financeEmail = 'finance@uams.edu';
  let financeUser = await User.findOne({ email: financeEmail });
  if (!financeUser) {
    financeUser = await User.create({
      email: financeEmail,
      passwordHash: 'Finance@UAMS2024!',
      role: ROLES.FINANCE_STAFF,
      isActive: true,
      mustChangePassword: false,
    });
    console.log(`✅  Finance Staff:  ${financeEmail}  /  Finance@UAMS2024!`);
  } else {
    console.log(`⚠️   Finance user already exists: ${financeEmail}`);
  }

  // ── 3. Demo Main Agent (Gold, Active) ─────────────────────
  const mainAgentEmail = 'goldagency@demo.com';
  let mainAgentUser = await User.findOne({ email: mainAgentEmail });
  if (!mainAgentUser) {
    mainAgentUser = await User.create({
      email: mainAgentEmail,
      passwordHash: 'Agent@UAMS2024!',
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
    const subAgentEmail = 'subagent@demo.com';
    let subAgentUser = await User.findOne({ email: subAgentEmail });
    if (!subAgentUser) {
      subAgentUser = await User.create({
        email: subAgentEmail,
        passwordHash: 'SubAgent@UAMS2024!',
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

      console.log(`✅  Sub-Agent:      ${subAgentEmail}  /  SubAgent@UAMS2024!`);
    }

    console.log(`✅  Main Agent:     ${mainAgentEmail}  /  Agent@UAMS2024!`);
  } else {
    console.log(`⚠️   Demo main agent already exists: ${mainAgentEmail}`);
  }

  console.log('\n─────────────────────────────────────────────────────────────────────');
  console.log('🏛️  UAMS Seed Complete! Login credentials:\n');
  console.log('  Role              Email                          Password');
  console.log('  ──────────────   ─────────────────────────────  ───────────────────────');
  console.log('  Super Admin       superadmin@uams.system         SuperAdmin@UAMS2024!');
  console.log('  University Admin  admin@uams.edu                 Admin@UAMS2024!');
  console.log('  Finance Staff     finance@uams.edu               Finance@UAMS2024!');
  console.log('  Main Agent        goldagency@demo.com            Agent@UAMS2024!');
  console.log('  Sub-Agent         subagent@demo.com              SubAgent@UAMS2024!');
  console.log('─────────────────────────────────────────────────────────────────────\n');

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error('❌  Seed failed:', err);
  process.exit(1);
});
