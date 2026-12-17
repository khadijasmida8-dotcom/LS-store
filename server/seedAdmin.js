// Creates or updates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD in .env
// Run: npm run seed:admin
import mongoose from 'mongoose';
import User from './models/User.js';

const { MONGO_URI, DB_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env first.');
  process.exit(1);
}

await mongoose.connect(MONGO_URI, { dbName: DB_NAME || 'lsstore-dev' });
let user = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() }).select('+password');
if (user) {
  user.role = 'admin';
  user.password = ADMIN_PASSWORD;
} else {
  user = new User({ firstName: 'Khadija', lastName: 'Admin', email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: 'admin' });
}
await user.save();
console.log(`Admin ready: ${user.email}`);
await mongoose.disconnect();
