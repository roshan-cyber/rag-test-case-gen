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
