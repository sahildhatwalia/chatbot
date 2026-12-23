import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { connectDatabase } from '../config/db.js';
import { User } from '../models/User.js';
import { ChatSession } from '../models/ChatSession.js';
import { Message } from '../models/Message.js';
import { KnowledgeDocument } from '../models/Document.js';
import { getUserNamespace } from '../services/pineconeService.js';
import { ingestDocumentBuffer } from '../services/ingestionService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const sampleDocsDir = path.resolve(__dirname, '../../../sample-docs');

async function seed() {
  const connected = await connectDatabase();
  if (!connected) {
    console.error('Could not connect to MongoDB. Check MONGO_URI in server/.env.');
    process.exit(1);
  }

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
    console.log(`[seed] Created demo user: ${user.email}`);
  } else {
    console.log(`[seed] Demo user already exists: ${user.email}`);
  }

  const existingSession = await ChatSession.findOne({ userId: user._id });
  if (!existingSession) {
    const session = await ChatSession.create({
      userId: user._id,
      title: 'Welcome to Supportly',
      lastMessageAt: new Date(),
    });
    await Message.create([
      {
        sessionId: session._id,
        userId: user._id,
        role: 'user',
        content: 'How does Supportly answer questions?',
      },
      {
        sessionId: session._id,
        userId: user._id,
        role: 'assistant',
        content:
          "Welcome to **Supportly**! Upload your PDF, Markdown, or TXT documents in the **Knowledge Base**, and I'll chunk, embed, and index them into **Pinecone**. When you ask a question, I retrieve the most relevant passages and stream a concise, source-backed answer right here in real time.",
        sources: [],
      },
    ]);
    console.log('[seed] Created sample welcome chat session.');
  }

  if (env.hasOpenAI() && env.hasPinecone()) {
    const files = ['refund-policy.md', 'billing-faq.md', 'shipping-guide.txt'];
    for (const filename of files) {
      const exists = await KnowledgeDocument.findOne({ userId: user._id, filename });
      if (exists) {
        console.log(`[seed] Skipping already indexed doc: ${filename}`);
        continue;
      }
      const filePath = path.join(sampleDocsDir, filename);
      const buffer = await fs.readFile(filePath);
      const docRecord = await KnowledgeDocument.create({
        userId: user._id,
        filename,
        mimeType: filename.endsWith('.md') ? 'text/markdown' : 'text/plain',
        sizeBytes: buffer.length,
        status: 'chunking',
        pineconeNamespace: getUserNamespace(user._id),
      });
      console.log(`[seed] Indexing ${filename} into Pinecone...`);
      await ingestDocumentBuffer(docRecord, buffer);
    }
  } else {
    console.log(
      '[seed] Skipping sample-doc vector indexing (set OPENAI_API_KEY and PINECONE_API_KEY in server/.env to index them).'
    );
  }

  console.log('[seed] Done!');
  process.exit(0);
}

seed().catch((err) => {
  console.error('[seed] Error:', err);
  process.exit(1);
});

