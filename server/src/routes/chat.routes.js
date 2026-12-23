import express from 'express';
import { z } from 'zod';
import { ChatSession } from '../models/ChatSession.js';
import { Message } from '../models/Message.js';
import { requireAuth } from '../middleware/auth.js';
import { chatLimiter } from '../middleware/rateLimiter.js';
import { HttpError } from '../middleware/errorHandler.js';
import { streamRagAnswer } from '../services/ragService.js';

const router = express.Router();

const messageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Please enter a message.')
    .max(2000, 'Message is too long (max 2000 characters).'),
});

const feedbackSchema = z.object({
  feedback: z.enum(['up', 'down']).nullable(),
});

router.use(requireAuth);

function generateTitleFromMessage(content) {
  const cleaned = content.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 44) return cleaned;
  return `${cleaned.slice(0, 41).trim()}...`;
}

function sendSse(res, event, data) {
  if (res.writableEnded) return;
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

router.post('/:sessionId/stream', chatLimiter, async (req, res, next) => {
  let abortController = null;
  let headersSent = false;

  try {
    const { content } = messageSchema.parse(req.body);

    const session = await ChatSession.findOne({
      _id: req.params.sessionId,
      userId: req.user._id,
    });
    if (!session) {
      throw new HttpError(404, 'Chat session not found.');
    }

    const previousMessages = await Message.find({
      sessionId: session._id,
      userId: req.user._id,
    })
      .sort({ createdAt: 1 })
      .limit(20);

    const userMessage = await Message.create({
      sessionId: session._id,
      userId: req.user._id,
      role: 'user',
      content,
    });

    if (previousMessages.length === 0 || session.title === 'New conversation') {
      session.title = generateTitleFromMessage(content);
    }
    session.lastMessageAt = new Date();
    await session.save();

    // Establish SSE stream
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    headersSent = true;

    abortController = new AbortController();
    req.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    sendSse(res, 'meta', {
      userMessage: userMessage.toClientJSON(),
      sessionTitle: session.title,
    });

    const result = await streamRagAnswer({
      userId: req.user._id,
      question: content,
      history: previousMessages,
      signal: abortController.signal,
      onSources: (sources) => sendSse(res, 'sources', sources),
      onToken: (text) => sendSse(res, 'token', { text }),
    });

    const finalContent =
      result.content ||
      "I stopped generating that response. Feel free to ask again anytime!";

    const assistantMessage = await Message.create({
      sessionId: session._id,
      userId: req.user._id,
      role: 'assistant',
      content: finalContent,
      sources: result.sources,
    });

    session.lastMessageAt = new Date();
    await session.save();

    sendSse(res, 'done', {
      message: assistantMessage.toClientJSON(),
      sessionTitle: session.title,
    });
    res.end();
  } catch (err) {
    if (headersSent) {
      sendSse(res, 'error', {
        message: err.message || 'Unable to stream response right now. Please retry.',
      });
      res.end();
      return;
    }
    next(err);
  }
});

router.patch('/messages/:messageId/feedback', async (req, res, next) => {
  try {
    const { feedback } = feedbackSchema.parse(req.body);
    const message = await Message.findOneAndUpdate(
      { _id: req.params.messageId, userId: req.user._id, role: 'assistant' },
      { feedback },
      { new: true }
    );

    if (!message) {
      throw new HttpError(404, 'Message not found.');
    }

    return res.json({ message: message.toClientJSON() });
  } catch (err) {
    return next(err);
  }
});

export default router;

