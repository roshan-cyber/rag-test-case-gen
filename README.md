# RAG Test Case Generator for E-Commerce Portal

A full-stack RAG pipeline that generates test cases for an e-commerce portal using Mistral embeddings for vector search and Groq (LLaMA 3.3) for test case generation.

## Architecture

| Role | Provider |
|------|----------|
| Embeddings | Mistral (`mistral-embed`) |
| Vector search | In-memory cosine similarity |
| LLM generation | Groq (`llama-3.3-70b-versatile`) |

## What it includes

- **Backend** (Node.js + Express):
  - PDF upload and text extraction (formidable + pdf-parse)
  - In-memory vector store with Mistral embeddings
  - Groq LLM for test case generation via OpenAI-compatible API
  - Sample e-commerce BRD content and module definitions
- **Frontend** (React + Vite):
  - Upload BRD PDF or use bundled sample PDF
  - Generate 500 test cases with markdown table output
  - Dark theme UI
- A generation script to create 1000 synthetic e-commerce test cases across 10 modules

## Installation

1. Copy `.env.example` to `.env` and set your keys:
   ```bash
   cp .env.example .env
   ```
   - You need a [Mistral API key](https://console.mistral.ai/) (for embeddings)
   - You need a [Groq API key](https://console.groq.com/) (for LLM generation)
   - `.env` is gitignored and will not be committed.

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the app:
   ```bash
   npm run dev
   ```

4. Open the UI at `http://localhost:8000`

> The frontend runs on port `8000` and proxies API calls to the backend on port `8001`.

## API

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/modules` | Returns the e-commerce module list |
| GET | `/api/sample-requirement` | Returns sample BRD text |
| GET | `/api/sample-pdf` | Parses bundled sample PDF and returns extracted text |
| POST | `/api/upload-pdf` | Upload a BRD PDF and extract text |
| POST | `/api/ingest` | Ingest requirement text into vector store |
| POST | `/api/generate` | Generate test cases using RAG + Groq LLM |

## Generate 1000 test cases locally

```bash
npm run generate
```

Generated files are written to `backend/sample-data/generated-test-cases.json` and `.csv`.

## Environment Variables

| Variable | Description |
|----------|-------------|
| `MISTRAL_API_KEY` | Your Mistral API key |
| `MISTRAL_API_BASE` | `https://api.mistral.ai` |
| `MISTRAL_EMBED_MODEL` | `mistral-embed` |
| `GROQ_API_KEY` | Your Groq API key |
| `GROQ_API_BASE` | `https://api.groq.com/openai/v1` |
| `GROQ_LLM_MODEL` | `llama-3.3-70b-versatile` |
| `PORT` | Backend port (default `8001`) |
