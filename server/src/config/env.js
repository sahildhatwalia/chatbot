import dotenv from 'dotenv';

dotenv.config();

const toInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toFloat = (value, fallback) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const isRealKey = (val) => {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  return !(
    trimmed.includes('your-') ||
    trimmed.includes('replace-with') ||
    trimmed === 'sk-...'
  );
};

export const env = {
  port: toInt(process.env.PORT, 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',

  mongoUri: process.env.MONGO_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'supportly-dev-jwt-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiChatModel: process.env.OPENAI_CHAT_MODEL || 'gpt-4o-mini',
  openaiEmbeddingModel: process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',

  pineconeApiKey: process.env.PINECONE_API_KEY || '',
  pineconeIndexName: process.env.PINECONE_INDEX_NAME || 'supportly-kb',

  ragTopK: toInt(process.env.RAG_TOP_K, 4),
  ragMinScore: toFloat(process.env.RAG_MIN_SCORE, 0.25),
  chunkSize: toInt(process.env.CHUNK_SIZE, 800),
  chunkOverlap: toInt(process.env.CHUNK_OVERLAP, 120),
  maxUploadMb: toInt(process.env.MAX_UPLOAD_MB, 10),

  demoEmail: process.env.DEMO_USER_EMAIL || 'demo@supportly.app',
  demoPassword: process.env.DEMO_USER_PASSWORD || 'DemoUser123!',

  hasMongo: () => Boolean(env.mongoUri && env.mongoUri.trim().length > 0),
  hasOpenAI: () => isRealKey(env.openaiApiKey),
  hasPinecone: () => isRealKey(env.pineconeApiKey) && Boolean(env.pineconeIndexName.trim()),
};

