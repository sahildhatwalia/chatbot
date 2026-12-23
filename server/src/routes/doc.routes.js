import express from 'express';
import path from 'node:path';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { KnowledgeDocument } from '../models/Document.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import {
  checkPineconeStatus,
  deleteDocumentVectors,
  getUserNamespace,
} from '../services/pineconeService.js';
import { ingestDocumentBuffer } from '../services/ingestionService.js';
import { semanticSearch } from '../services/ragService.js';

const router = express.Router();

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.md', '.txt']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new HttpError(400, 'Only PDF, Markdown (.md), and TXT files are supported.'));
      return;
    }
    cb(null, true);
  },
});

const searchSchema = z.object({
  query: z.string().trim().min(2, 'Enter at least 2 characters to search.').max(500),
  topK: z.number().int().min(1).max(10).optional(),
});

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const [documents, pinecone] = await Promise.all([
      KnowledgeDocument.find({ userId: req.user._id }).sort({ createdAt: -1 }),
      checkPineconeStatus(),
    ]);

    return res.json({
      documents: documents.map((d) => d.toClientJSON()),
      pinecone,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/upload', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new HttpError(400, 'Please choose a PDF, Markdown, or TXT file to upload.');
    }

    const docRecord = await KnowledgeDocument.create({
      userId: req.user._id,
      filename: req.file.originalname,
      mimeType: req.file.mimetype || 'application/octet-stream',
      sizeBytes: req.file.size,
      status: 'chunking',
      pineconeNamespace: getUserNamespace(req.user._id),
    });

    // Process chunking, embeddings, and Pinecone upsert in background so UI shows live progress
    const bufferCopy = Buffer.from(req.file.buffer);
    setImmediate(() => {
      ingestDocumentBuffer(docRecord, bufferCopy).catch((err) => {
        console.error('[upload] Async ingestion error:', err.message);
      });
    });

    return res.status(202).json({ document: docRecord.toClientJSON() });
  } catch (err) {
    return next(err);
  }
});

router.post('/search', async (req, res, next) => {
  try {
    const { query, topK } = searchSchema.parse(req.body);
    const results = await semanticSearch(req.user._id, query, {
      topK: topK || env.ragTopK,
      minScore: 0.15,
    });
    return res.json({ results });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const doc = await KnowledgeDocument.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!doc) {
      throw new HttpError(404, 'Document not found.');
    }

    if (env.hasPinecone() && doc.status === 'ready') {
      try {
        await deleteDocumentVectors(doc.pineconeNamespace, doc._id, doc.chunkCount);
      } catch (err) {
        console.warn(`[docs] Could not delete vectors for ${doc._id}:`, err.message);
      }
    }

    await doc.deleteOne();
    return res.json({ deletedId: req.params.id });
  } catch (err) {
    return next(err);
  }
});

export default router;

