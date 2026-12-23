import path from 'node:path';
import { createRequire } from 'node:module';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { OpenAIEmbeddings } from '@langchain/openai';
import { env } from '../config/env.js';
import { HttpError } from '../middleware/errorHandler.js';
import { KnowledgeDocument } from '../models/Document.js';
import { upsertVectors } from './pineconeService.js';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse/lib/pdf-parse.js');

export function createEmbeddingsClient() {
  if (!env.hasOpenAI()) {
    throw new HttpError(
      503,
      'OpenAI is not configured yet. Add OPENAI_API_KEY to server/.env.'
    );
  }
  return new OpenAIEmbeddings({
    apiKey: env.openaiApiKey,
    model: env.openaiEmbeddingModel,
  });
}

async function extractPages(buffer, filename) {
  const ext = path.extname(filename).toLowerCase();

  if (ext === '.pdf') {
    const pages = [];
    const data = await pdfParse(buffer, {
      pagerender: async (pageData) => {
        const textContent = await pageData.getTextContent();
        const text = textContent.items
          .map((item) => item.str)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        pages.push(text);
        return text;
      },
    });

    const filtered = pages
      .map((text, idx) => ({ page: idx + 1, text }))
      .filter((p) => p.text.length > 0);

    if (filtered.length > 0) {
      return { pages: filtered, pageCount: data.numpages || filtered.length };
    }

    const fallbackText = (data.text || '').trim();
    return {
      pages: fallbackText ? [{ page: 1, text: fallbackText }] : [],
      pageCount: data.numpages || 1,
    };
  }

  if (ext === '.md' || ext === '.txt') {
    const text = buffer.toString('utf8').replace(/\r\n/g, '\n').trim();
    if (!text) return { pages: [], pageCount: 1 };

    // Split markdown/text into logical sections so citations feel accurate
    const sections = text.split(/\n{3,}|(?=^#{1,2}\s)/m).filter((s) => s.trim().length > 0);
    if (sections.length > 1) {
      return {
        pages: sections.map((section, idx) => ({ page: idx + 1, text: section.trim() })),
        pageCount: sections.length,
      };
    }

    return { pages: [{ page: 1, text }], pageCount: 1 };
  }

  throw new HttpError(400, 'Unsupported file type. Please upload a PDF, Markdown (.md), or TXT file.');
}

export async function ingestDocumentBuffer(docRecord, buffer) {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: env.chunkSize,
    chunkOverlap: env.chunkOverlap,
  });

  try {
    docRecord.status = 'chunking';
    await docRecord.save();

    const { pages, pageCount } = await extractPages(buffer, docRecord.filename);
    if (pages.length === 0) {
      throw new Error('No readable text found inside this file.');
    }

    const chunks = [];
    let chunkIndex = 0;

    for (const p of pages) {
      const splitDocs = await splitter.createDocuments([p.text]);
      for (const sd of splitDocs) {
        const cleanText = sd.pageContent.trim();
        if (!cleanText) continue;
        chunks.push({
          chunkIndex,
          page: p.page,
          text: cleanText,
        });
        chunkIndex += 1;
      }
    }

    if (chunks.length === 0) {
      throw new Error('Document produced zero text chunks after splitting.');
    }

    docRecord.status = 'embedding';
    docRecord.pageCount = pageCount;
    docRecord.chunkCount = chunks.length;
    docRecord.previewChunks = chunks.slice(0, 8);
    await docRecord.save();

    const embeddings = createEmbeddingsClient();
    const vectors = [];
    const batchSize = 50;

    for (let i = 0; i < chunks.length; i += batchSize) {
      const slice = chunks.slice(i, i + batchSize);
      const valuesList = await embeddings.embedDocuments(slice.map((c) => c.text));

      for (let j = 0; j < slice.length; j += 1) {
        const chunk = slice[j];
        vectors.push({
          id: `${docRecord._id}_${chunk.chunkIndex}`,
          values: valuesList[j],
          metadata: {
            userId: docRecord.userId.toString(),
            documentId: docRecord._id.toString(),
            docName: docRecord.filename,
            page: chunk.page,
            chunkIndex: chunk.chunkIndex,
            text: chunk.text.slice(0, 3500),
          },
        });
      }
    }

    await upsertVectors(docRecord.pineconeNamespace, vectors);

    docRecord.status = 'ready';
    docRecord.errorMessage = null;
    await docRecord.save();
    return docRecord;
  } catch (err) {
    console.error(`[ingestion] Failed for ${docRecord.filename}:`, err.message);
    await KnowledgeDocument.findByIdAndUpdate(docRecord._id, {
      status: 'failed',
      errorMessage: err.message || 'Failed to index document.',
    });
    return null;
  }
}

