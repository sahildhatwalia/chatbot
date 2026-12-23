import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { requireAuth, requireDb, signToken } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { HttpError } from '../middleware/errorHandler.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name (at least 2 characters).').max(80),
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters long.').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
  password: z.string().min(1, 'Please enter your password.'),
});

router.post('/register', authLimiter, requireDb, async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email });
    if (existing) {
      throw new HttpError(409, 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await User.create({
      name: data.name,
      email: data.email,
      passwordHash,
      role: 'user',
    });

    const token = signToken(user);
    return res.status(201).json({ token, user: user.toSafeJSON() });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authLimiter, requireDb, async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await User.findOne({ email: data.email }).select('+passwordHash');
    if (!user) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    const valid = await bcrypt.compare(data.password, user.passwordHash);
    if (!valid) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    const token = signToken(user);
    return res.json({ token, user: user.toSafeJSON() });
  } catch (err) {
    return next(err);
  }
});

router.post('/demo', authLimiter, requireDb, async (_req, res, next) => {
  try {
    let user = await User.findOne({ email: env.demoEmail.toLowerCase() });
    if (!user) {
      const passwordHash = await bcrypt.hash(env.demoPassword, 10);
      user = await User.create({
        name: 'Alex Rivera',
        email: env.demoEmail.toLowerCase(),
        passwordHash,
        role: 'user',
        isDemo: true,
      });
    }

    const token = signToken(user);
    return res.json({ token, user: user.toSafeJSON() });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res) => {
  return res.json({ user: req.user.toSafeJSON() });
});

export default router;

