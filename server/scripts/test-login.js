/**
 * Test script to verify seeded user credentials
 * Run: node scripts/test-login.js
 */

require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/uams';

async function testLogin() {
  console.log('\n🔍 Testing Login Credentials...\n');
  await mongoose.connect(MONGO_URI);
  console.log('✅ MongoDB connected\n');

  const testCredentials = [
    { email: 'superadmin@uams.system', password: 'SuperAdmin@UAMS2024!' },
    { email: 'admin@uams.edu', password: 'Admin@UAMS2024!' },
    { email: 'finance@uams.edu', password: 'Finance@UAMS2024!' },
    { email: 'goldagency@demo.com', password: 'Agent@UAMS2024!' },
    { email: 'subagent@demo.com', password: 'SubAgent@UAMS2024!' },
  ];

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
