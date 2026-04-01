/**
 * Test script to verify seeded user credentials
 * Run: node scripts/test-login.js
 */

require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  throw new Error('MONGO_URI must be configured.');
}

async function testLogin() {
  console.log('\n🔍 Testing Login Credentials...\n');
  await mongoose.connect(MONGO_URI);
  console.log('✅ MongoDB connected\n');

  const testCredentials = [
    { email: process.env.SEED_SUPER_ADMIN_EMAIL, password: process.env.SEED_SUPER_ADMIN_PASSWORD },
    { email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD },
    { email: process.env.SEED_FINANCE_EMAIL, password: process.env.SEED_FINANCE_PASSWORD },
    { email: process.env.SEED_MAIN_AGENT_EMAIL, password: process.env.SEED_MAIN_AGENT_PASSWORD },
    { email: process.env.SEED_SUB_AGENT_EMAIL, password: process.env.SEED_SUB_AGENT_PASSWORD },
  ].filter((cred) => cred.email && cred.password);

  for (const cred of testCredentials) {
    const user = await User.findOne({ email: cred.email.toLowerCase() }).select('+passwordHash');
    
    if (!user) {
      console.log(`❌ ${cred.email} - USER NOT FOUND`);
      continue;
    }

    const isMatch = await bcrypt.compare(cred.password, user.passwordHash);
    
    console.log(`${isMatch ? '✅' : '❌'} ${cred.email}`);
    console.log(`   Active: ${user.isActive}`);
    console.log(`   Role: ${user.role}`);
    console.log(`   Password Match: ${isMatch}`);
    console.log('');
  }

  await mongoose.disconnect();
  process.exit(0);
}

testLogin().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
