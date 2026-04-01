const mongoose = require('mongoose');

const connectDB = async () => {
  const MONGO_URI = process.env.MONGO_URI;
  if (!MONGO_URI) {
    throw new Error('MONGO_URI must be configured.');
  }
  let retries = 5;

  while (retries > 0) {
    try {
      const conn = await mongoose.connect(MONGO_URI, {
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      });

      console.log(`✅  MongoDB connected: ${conn.connection.host}`);

      mongoose.connection.on('disconnected', () => {
        console.warn('⚠️  MongoDB disconnected. Attempting reconnect...');
      });

      mongoose.connection.on('error', (err) => {
        console.error('❌  MongoDB error:', err.message);
      });

      break;
    } catch (err) {
      retries -= 1;
      console.error(`❌  MongoDB connection failed. Retries left: ${retries}`);
      console.error('   ', err.message);

      if (retries === 0) {
        console.error('💥  Could not connect to MongoDB. Exiting.');
        process.exit(1);
      }

      await new Promise((res) => setTimeout(res, 3000));
    }
  }
};

module.exports = connectDB;
