import { Pinecone } from '@pinecone-database/pinecone';
import { env } from '../config/env.js';
import { HttpError } from '../middleware/errorHandler.js';

let pineconeClient = null;

function getClient() {
  if (!env.hasPinecone()) {
    throw new HttpError(
      503,
      'Pinecone is not configured yet. Add PINECONE_API_KEY and PINECONE_INDEX_NAME to server/.env.'
    );
  }
  if (!pineconeClient) {
    pineconeClient = new Pinecone({ apiKey: env.pineconeApiKey });
  }
  return pineconeClient;
}

export function getIndex() {
  return getClient().index(env.pineconeIndexName);
}

export function getUserNamespace(userId) {
  return `user_${userId.toString()}`;
}

export async function checkPineconeStatus() {
  if (!env.hasPinecone()) {
    return {
      configured: false,
      connected: false,
      indexName: env.pineconeIndexName || null,
      message: 'Add PINECONE_API_KEY and PINECONE_INDEX_NAME to server/.env',
    };
  }

  try {
    const index = getIndex();
    const stats = await index.describeIndexStats();
    return {
      configured: true,
      connected: true,
      indexName: env.pineconeIndexName,
      dimension: stats.dimension || 1536,
      totalVectorCount: stats.totalRecordCount ?? stats.totalVectorCount ?? 0,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      indexName: env.pineconeIndexName,
      message: err.message,
    };
  }
}

export async function upsertVectors(namespace, vectors) {
  const index = getIndex().namespace(namespace);
  const batchSize = 100;

  for (let i = 0; i < vectors.length; i += batchSize) {
    const batch = vectors.slice(i, i + batchSize);
    await index.upsert(batch);
  }
}

export async function queryVectors(namespace, embedding, { topK = env.ragTopK, minScore = env.ragMinScore } = {}) {
  const index = getIndex().namespace(namespace);
  const response = await index.query({
    vector: embedding,
    topK,
    includeMetadata: true,
  });

  const matches = response.matches || [];
  return matches
    .filter((m) => (m.score ?? 0) >= minScore)
    .map((m) => ({
      id: m.id,
      score: Number((m.score ?? 0).toFixed(4)),
      documentId: String(m.metadata?.documentId || ''),
      docName: String(m.metadata?.docName || 'Document'),
      page: Number(m.metadata?.page || 1),
      chunkIndex: Number(m.metadata?.chunkIndex || 0),
      snippet: String(m.metadata?.text || ''),
    }));
}

export async function deleteDocumentVectors(namespace, documentId, chunkCount = 0) {
  const index = getIndex().namespace(namespace);
  try {
    await index.deleteMany({ documentId: { $eq: documentId.toString() } });
  } catch (err) {
    // Fallback for index tiers that only support deletion by ID list
    if (chunkCount > 0) {
      const ids = Array.from({ length: chunkCount }, (_, i) => `${documentId}_${i}`);
      await index.deleteMany(ids);
      return;
    }
    throw err;
  }
}

