import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { connectDatabase, isDbConnected } from './config/db.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.routes.js';
import sessionRoutes from './routes/session.routes.js';
import chatRoutes from './routes/chat.routes.js';
import docRoutes from './routes/doc.routes.js';
import { checkPineconeStatus } from './services/pineconeService.js';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.clientUrl.split(',').map((o) => o.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
app.use('/api', apiLimiter);

app.get('/api/health', async (_req, res) => {
  const pinecone = await checkPineconeStatus();
  res.json({
    status: 'ok',
    service: 'Supportly API',
    mongoConnected: isDbConnected(),
    openaiConfigured: env.hasOpenAI(),
    pinecone,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/documents', docRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function start() {
  await connectDatabase();
  app.listen(env.port, () => {
    console.log(`[server] Supportly API running on http://localhost:${env.port}`);
    console.log(
      `[server] Status — MongoDB: ${isDbConnected() ? 'connected' : 'not connected'} | OpenAI: ${
        env.hasOpenAI() ? 'configured' : 'missing key'
      } | Pinecone: ${env.hasPinecone() ? 'configured' : 'missing key'}`
    );
  });
}

start();

