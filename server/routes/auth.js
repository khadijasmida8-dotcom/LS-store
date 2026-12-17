import { Router } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';
import { cleanPhone, isEmail, text, firstError } from '../lib/validate.js';

const router = Router();
const sign = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });

router.use((_req, res, next) => {
  if (mongoose.connection.readyState !== 1)
    return res.status(503).json({ message: 'Database unavailable' });
  next();
});

router.post('/register', async (req, res, next) => {
  try {
    const { password, language } = req.body;
    const firstName = text(req.body.firstName);
    const lastName = text(req.body.lastName);
    const email = text(req.body.email).toLowerCase();
    const isBusiness = req.body.accountType === 'business';

    if (!firstName || !lastName || !email || !password)
      return res.status(400).json({ message: 'All fields are required' });
    if (!isEmail(email)) return res.status(400).json({ message: 'Enter a valid email address' });
    if (typeof password !== 'string' || password.length < 6)
      return res.status(400).json({ message: 'Password must be at least 6 characters' });

    const account = { firstName, lastName, email, password, language };
    if (isBusiness) {
      const company = { name: text(req.body.companyName), taxId: text(req.body.taxId), phone: cleanPhone(req.body.companyPhone) };
      if (company.name.length < 2) return res.status(400).json({ message: 'Enter the company name' });
      if (!company.taxId) return res.status(400).json({ message: 'Enter the tax ID (matricule fiscal)' });
      if (!company.phone) return res.status(400).json({ message: 'Enter a valid company phone number' });
      // Business accounts can buy in bulk once the shop approves them
      Object.assign(account, { role: 'business', company, businessStatus: 'pending' });
    }

    if (await User.exists({ email })) return res.status(409).json({ message: 'Email already registered' });
    const user = await User.create(account);
    res.status(201).json({ token: sign(user._id), user: user.toPublic() });
  } catch (err) {
    if (err.name === 'ValidationError') return res.status(400).json({ message: firstError(err) });
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = typeof email === 'string' && (await User.findOne({ email: email.trim().toLowerCase() }).select('+password'));
    if (!user || !(await user.matchPassword(password || '')))
      return res.status(401).json({ message: 'Invalid email or password' });
    res.json({ token: sign(user._id), user: user.toPublic() });
  } catch (err) {
    next(err);
  }
});

router.get('/me', protect, (req, res) => res.json({ user: req.user.toPublic() }));

export default router;
