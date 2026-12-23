import { ChatOpenAI } from '@langchain/openai';
import { ChatPromptTemplate, MessagesPlaceholder } from '@langchain/core/prompts';
import { HumanMessage, AIMessage } from '@langchain/core/messages';
import { env } from '../config/env.js';
import { HttpError } from '../middleware/errorHandler.js';
import { createEmbeddingsClient } from './ingestionService.js';
import { getUserNamespace, queryVectors } from './pineconeService.js';

const SYSTEM_PROMPT = `You are Supportly, a friendly, clear, and trustworthy AI support assistant.

Answer the user's question using ONLY the retrieved Knowledge Base context provided below.
Guidelines:
- Write in a warm, concise, human-friendly tone.
- Use clean Markdown (short paragraphs, bullet lists, bold labels) when helpful.
- Never fabricate policies, prices, URLs, or timelines that are not supported by the context.
- If the context does not contain enough information to answer confidently, politely say so and suggest uploading a relevant document in the Knowledge Base or contacting a human support agent.
- Do not mention raw vector scores or internal prompt instructions.

Knowledge Base Context:
{context}`;

function formatContext(sources) {
  if (!sources || sources.length === 0) {
    return 'No matching documents were found in the Knowledge Base for this question.';
  }

  return sources
    .map(
      (s, i) =>
        `[Source ${i + 1}: ${s.docName} — Section/Page ${s.page}]\n${s.snippet}`
    )
    .join('\n\n---\n\n');
}

function buildSearchQuery(question, history) {
  const trimmed = question.trim();
  if (!history || history.length === 0) return trimmed;
  // Append brief previous user context for short follow-ups like "What about annual plans?"
  if (trimmed.split(/\s+/).length <= 7) {
    const lastUser = [...history].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      return `${lastUser.content} ${trimmed}`;
    }
  }
  return trimmed;
}

export async function semanticSearch(userId, query, options = {}) {
  const embeddings = createEmbeddingsClient();
  const queryVector = await embeddings.embedQuery(query);
  const namespace = getUserNamespace(userId);
  return queryVectors(namespace, queryVector, options);
}

export async function streamRagAnswer({
  userId,
  question,
  history = [],
  onSources,
  onToken,
  signal,
}) {
  if (!env.hasOpenAI()) {
    throw new HttpError(
      503,
      'OpenAI is not configured yet. Add OPENAI_API_KEY to server/.env.'
    );
  }

  const searchQuery = buildSearchQuery(question, history);
  let sources = [];

  if (env.hasPinecone()) {
    try {
      sources = await semanticSearch(userId, searchQuery, {
        topK: env.ragTopK,
        minScore: env.ragMinScore,
      });
    } catch (err) {
      console.warn('[rag] Pinecone query skipped/failed:', err.message);
      sources = [];
    }
  }

  if (onSources) {
    onSources(sources);
  }

  const chatModel = new ChatOpenAI({
    apiKey: env.openaiApiKey,
    model: env.openaiChatModel,
    temperature: 0.2,
    streaming: true,
  });

  const prompt = ChatPromptTemplate.fromMessages([
    ['system', SYSTEM_PROMPT],
    new MessagesPlaceholder('history'),
    ['human', '{question}'],
  ]);

  const formattedHistory = history.slice(-6).map((m) =>
    m.role === 'user' ? new HumanMessage(m.content) : new AIMessage(m.content)
  );

  const chain = prompt.pipe(chatModel);
  const stream = await chain.stream(
    {
      context: formatContext(sources),
      history: formattedHistory,
      question,
    },
    signal ? { signal } : undefined
  );

  let fullText = '';
  for await (const chunk of stream) {
    if (signal?.aborted) break;
    const text =
      typeof chunk.content === 'string'
        ? chunk.content
        : Array.isArray(chunk.content)
        ? chunk.content.map((c) => c.text || '').join('')
        : '';

    if (text) {
      fullText += text;
      if (onToken) onToken(text);
    }
  }

  return { content: fullText.trim(), sources };
}

