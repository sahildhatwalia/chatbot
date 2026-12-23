# Supportly — AI-Powered Support Chatbot (GenAI + MERN Stack)

> **Smart support made effortless.**  
> Full-stack AI customer support assistant built with **OpenAI**, **LangChain RAG**, **Pinecone Vector DB**, **MongoDB**, **Express**, **React**, and **Node.js**.

---

## Key Features

- **RAG Knowledge Base (LangChain + Pinecone):** Upload `.pdf`, `.md`, or `.txt` support docs. Documents are automatically chunked with `RecursiveCharacterTextSplitter`, embedded using OpenAI `text-embedding-3-small`, and indexed in Pinecone under per-user namespaces.
- **Real-Time Token Streaming (SSE):** Express streams OpenAI `gpt-4o-mini` responses token-by-token over Server-Sent Events (`POST /api/chat/:sessionId/stream`) with abort/stop support and Markdown rendering.
- **Clickable Source Citations:** Every grounded answer includes interactive citation pills (`Refund Policy.md · p.1`) that open a **Cited Source** drawer showing the exact retrieved passage and match score.
- **JWT Auth & Demo Account:** Bcrypt password hashing, JWT-protected REST APIs, rate limiting, Zod validation, and a one-click **Try Demo Account** login.
- **Chat Session Management:** Create, auto-title, search, rename, and delete persistent chat threads, plus thumbs up/down message feedback.
- **Human-Friendly Responsive UI:** Clean Soft Slate + Indigo SaaS design with Light/Dark mode toggle, mobile navigation drawer, and semantic search playground.

---

## Architecture

```text
React UI (Vite + Tailwind)
   │  JWT + REST / SSE
   ▼
Node.js + Express API
   ├── Auth & Sessions (MongoDB + Mongoose + JWT + Zod)
   └── LangChain RAG Service
          ├── RecursiveCharacterTextSplitter
          ├── OpenAI Embeddings (text-embedding-3-small)
          ├── Pinecone Vector DB (cosine semantic search)
          └── OpenAI Chat Model (gpt-4o-mini streaming)
```

---

## Quick Start

### 1. Prerequisites
- **Node.js 20+** (tested on v22)
- **MongoDB** (local or MongoDB Atlas free tier)
- **OpenAI API Key**
- **Pinecone API Key** + an index created with **Dimension: `1536`** and **Metric: `cosine`**

### 2. Configure Environment
```bash
cp server/.env.example server/.env
```
Fill in `MONGO_URI`, `JWT_SECRET`, `OPENAI_API_KEY`, `PINECONE_API_KEY`, and `PINECONE_INDEX_NAME` in `server/.env`.

### 3. Install Dependencies
```bash
cd server && npm install
cd ../client && npm install
```

### 4. Seed Demo User & Sample Docs *(Optional)*
```bash
cd server && npm run seed
```
This creates the demo user (`demo@supportly.app`) and indexes the files in `sample-docs/` (`refund-policy.md`, `billing-faq.md`, `shipping-guide.txt`).

### 5. Run Development Servers
In terminal 1:
```bash
cd server && npm run dev
```
In terminal 2:
```bash
cd client && npm run dev
```
Open **http://localhost:5173** and click **Try Demo Account** or create a new account.

---

## Project Structure

```text
livechatbot/
├── client/          # React 18 + Vite + Tailwind CSS frontend
├── server/          # Express + Mongoose + LangChain + Pinecone backend
└── sample-docs/     # Ready-to-upload support docs for testing RAG
```

