/**
 * Drop users collection and re-seed
 * Run: node scripts/reset-and-seed.js
 */

require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');
const { execSync } = require('child_process');

const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  throw new Error('MONGO_URI must be configured.');
}

async function resetAndSeed() {
  console.log('\n🗑️  Dropping users collection...\n');
  await mongoose.connect(MONGO_URI);
  
  await mongoose.connection.db.dropCollection('users').catch(() => {
    console.log('⚠️  Users collection does not exist, skipping drop');
  });
  
  console.log('✅ Users collection dropped\n');
  await mongoose.disconnect();
  
  console.log('🌱 Running seed script...\n');
  execSync('node scripts/seed.js', { stdio: 'inherit' });
}

resetAndSeed().catch((err) => {
  console.error('❌ Reset failed:', err);
  process.exit(1);
});
