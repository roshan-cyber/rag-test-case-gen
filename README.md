# RAG Test Case Generator

A full-stack RAG-based test case generator that combines:
- Pinecone for vector storage and embeddings (`multilingual-e5-large`)
- Groq-hosted LLM generation for test-case output
- A modern setup-first UI for provider and model selection

## What the app does

- PDF upload and text extraction (PDF, DOCX, TXT)
- Requirement text chunking and embedding via Pinecone Inference API
- Semantic vector search over ingested chunks using Pinecone
- LLM test-case generation using Groq
- General-purpose Q&A over uploaded documents
- A polished dashboard UI showing the end-to-end RAG flow

## Architecture

### Local development
- Frontend: React 18 + Vite (port `8000`)
- Backend: Node.js + Express (port `8001`)
- Vector DB: Pinecone (cloud-hosted, `multilingual-e5-large` embeddings, 1024 dimensions)
- LLM: Groq (OpenAI-compatible API)

### Vercel deployment
Serverless endpoints under `api/`:
- `/api/upload-pdf` — PDF text extraction
- `/api/generate` — Ingestion, retrieval, and LLM generation

## UI workflow

1. Open Setup and enter your Groq and Pinecone API keys
2. Click **Test Connection** to validate both providers
3. Upload a BRD document (PDF, DOCX, or TXT)
4. Ask questions or request test cases (e.g. "Generate 500 test cases")
5. Inspect retrieved context and generated output

### UI input fields
- **User Request**: the instruction or prompt (general Q&A, or test case generation)
- **Requirement Context**: the extracted BRD or requirement text

## What is included

- **Frontend** (React + Vite):
  - Setup-first credentials and model selection UI
  - Professional dashboard layout
  - Retrieval context visibility
  - Generated test-case table rendering

- **Backend** (Node.js + Express):
  - PDF/DOCX/TXT extraction with `formidable` + `pdf-parse` + `mammoth`
  - Chunking and embedding via Pinecone Inference API
  - Pinecone vector storage and semantic search
  - Groq chat-completion generation

- **Vercel-ready serverless routes**:
  - `api/*.js` endpoints for serverless deployment

## Prerequisites — API Key Setup

You need two free API keys before running the app.

### 1. Groq API Key (LLM)

1. Go to [console.groq.com](https://console.groq.com) and sign up / log in.
2. Navigate to **API Keys** in the left sidebar.
3. Click **Create API Key**, give it a name, and copy the key.
4. Free tier includes generous rate limits — no credit card required.

### 2. Pinecone API Key + Index Setup (Vector DB)

#### Get the API key
1. Go to [app.pinecone.io](https://app.pinecone.io) and sign up / log in.
2. Navigate to **API Keys** under your project.
3. Click **Create API Key**, copy the key and note your **Environment** (e.g. `us-east-1-aws`).

#### Create the index
1. In the Pinecone console, click **Indexes → Create Index**.
2. Fill in:
   | Field | Value |
   |-------|-------|
   | **Index name** | `rag-test-cases` |
   | **Dimension** | `1024` |
   | **Metric** | `cosine` |
3. Select your preferred cloud region and click **Create Index**.
4. Wait ~1 minute for the index to become **Ready**.

> The index name must match the `PINECONE_INDEX` env var (default: `rag-test-cases`).
> The dimension **must be 1024** — the app uses the `multilingual-e5-large` embedding model.

### 3. Quick start without .env (Vercel / Web)

If using the hosted Vercel deployment, simply open the app, click **Setup**, and enter both API keys directly in the UI. No environment variables needed — keys are sent per-request and never stored on the server.

## Local Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the app locally:
   ```bash
   npm run dev
   ```

4. Open the frontend at:
   ```text
   http://localhost:8000
   ```

> The Vite frontend runs on port `8000` and proxies API calls to the backend on port `8001`.

## Environment Variables

| Variable | Description |
|----------|-------------|
| `GROQ_API_KEY` | Your Groq API key for LLM generation |
| `GROQ_API_BASE` | Groq OpenAI-compatible API base URL |
| `GROQ_LLM_MODEL` | Groq LLM model to use |
| `PINECONE_API_KEY` | Your Pinecone API key for vector DB and embeddings |
| `PINECONE_INDEX` | Pinecone index name (default: `rag-test-cases`) |
| `PINECONE_NAMESPACE` | Pinecone namespace (default: `default`) |
| `PORT` | Local backend port (default `8001`) |
| `VITE_API_BASE` | Frontend API base for local or Vercel routing |

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/upload-pdf` | Uploads a PDF and extracts text |
| POST | `/api/generate` | Runs ingestion, retrieval, and LLM generation |

## Deployment Notes

For a public deployment, the recommended structure is:
- Vercel for the frontend
- Vercel serverless API routes for the API endpoints

For a fully persistent enterprise-grade RAG pipeline, a separate backend service is still recommended.
