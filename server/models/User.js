import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export const ROLES = ['customer', 'business', 'admin'];
export const BUSINESS_STATUSES = ['pending', 'approved', 'rejected'];

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    lastName: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    password: { type: String, required: true, minlength: 6, select: false },
    role: { type: String, enum: ROLES, default: 'customer', index: true },
    language: { type: String, enum: ['en', 'fr', 'ar'], default: 'en' },
    // Business accounts (companies buying in bulk)
    company: {
      name: { type: String, trim: true, maxlength: 120 },
      taxId: { type: String, trim: true, maxlength: 40 },
      phone: { type: String, trim: true, maxlength: 20 },
    },
    businessStatus: { type: String, enum: BUSINESS_STATUSES },
    // Fidelity card: `points` can be spent, `lifetimePoints` only grows and sets the tier
    points: { type: Number, default: 0 },
    lifetimePoints: { type: Number, default: 0 },
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.matchPassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.methods.toPublic = function () {
  const { _id, firstName, lastName, email, role, language, businessStatus, points, lifetimePoints } = this;
  const company = role === 'business' ? this.company?.toObject?.() ?? this.company : undefined;
  return { id: _id, firstName, lastName, email, role, language, company, businessStatus, points, lifetimePoints };
};

export default mongoose.model('User', userSchema);
