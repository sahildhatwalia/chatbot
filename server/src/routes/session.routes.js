import express from 'express';
import { z } from 'zod';
import { ChatSession } from '../models/ChatSession.js';
import { Message } from '../models/Message.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';

const router = express.Router();

const createSessionSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
});

const renameSessionSchema = z.object({
  title: z.string().trim().min(1, 'Session title cannot be empty.').max(120),
});

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const filter = { userId: req.user._id };

    if (q) {
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.title = { $regex: safe, $options: 'i' };
    }

    const sessions = await ChatSession.find(filter)
      .sort({ lastMessageAt: -1 })
      .limit(100);

    return res.json({ sessions: sessions.map((s) => s.toClientJSON()) });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const data = createSessionSchema.parse(req.body || {});
    const session = await ChatSession.create({
      userId: req.user._id,
      title: data.title || 'New conversation',
      lastMessageAt: new Date(),
    });

    return res.status(201).json({ session: session.toClientJSON() });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const data = renameSessionSchema.parse(req.body);
    const session = await ChatSession.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { title: data.title },
      { new: true }
    );

    if (!session) {
      throw new HttpError(404, 'Chat session not found.');
    }

    return res.json({ session: session.toClientJSON() });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const session = await ChatSession.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!session) {
      throw new HttpError(404, 'Chat session not found.');
    }

    await Message.deleteMany({ sessionId: session._id, userId: req.user._id });
    return res.json({ deletedId: req.params.id });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/messages', async (req, res, next) => {
  try {
    const session = await ChatSession.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!session) {
      throw new HttpError(404, 'Chat session not found.');
    }

    const messages = await Message.find({
      sessionId: session._id,
      userId: req.user._id,
    }).sort({ createdAt: 1 });

    return res.json({
      session: session.toClientJSON(),
      messages: messages.map((m) => m.toClientJSON()),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;

