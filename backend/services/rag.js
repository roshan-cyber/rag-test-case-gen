import dotenv from 'dotenv'
import axios from 'axios'

dotenv.config()

const MISTRAL_API_KEY = process.env.MISTRAL_API_KEY
const MISTRAL_API_BASE = process.env.MISTRAL_API_BASE || 'https://api.mistral.ai'
const MISTRAL_EMBED_MODEL = process.env.MISTRAL_EMBED_MODEL || 'mistral-embeddings'

const GROQ_API_KEY = process.env.GROQ_API_KEY
const GROQ_API_BASE = process.env.GROQ_API_BASE || 'https://api.groq.com/openai/v1'
const GROQ_LLM_MODEL = process.env.GROQ_LLM_MODEL || 'llama-3.3-70b-versatile'

const vectorStore = []

function cosineSimilarity(a, b) {
  let dot = 0, magA = 0, magB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    magA += a[i] * a[i]
    magB += b[i] * b[i]
  }
  return dot / (Math.sqrt(magA) * Math.sqrt(magB))
}

function chunkText(text, chunkSize = 500, overlap = 100) {
  const words = text.split(/\s+/)
  const chunks = []
  for (let i = 0; i < words.length; i += chunkSize - overlap) {
    chunks.push(words.slice(i, i + chunkSize).join(' '))
  }
  return chunks.filter(c => c.trim().length > 0)
}

async function embedText(text) {
  if (!MISTRAL_API_KEY) throw new Error('MISTRAL_API_KEY is not set')
  const response = await axios.post(
    `${MISTRAL_API_BASE}/v1/embeddings`,
    { model: MISTRAL_EMBED_MODEL, input: text },
    { headers: { Authorization: `Bearer ${MISTRAL_API_KEY}` } }
  )
  return response.data.data[0].embedding
}

async function ingestRequirements(text) {
  const chunks = chunkText(text)
  for (const chunk of chunks) {
    const vector = await embedText(chunk)
    vectorStore.push({ text: chunk, vector })
  }
  console.log(`Ingested ${chunks.length} chunks into vector store (${vectorStore.length} total)`)
}

async function searchSimilarRequirements(query) {
  if (vectorStore.length === 0) return []
  const queryEmbedding = await embedText(query)
  const scored = vectorStore.map(item => ({
    ...item,
    score: cosineSimilarity(queryEmbedding, item.vector)
  }))
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, 5)
}

async function generateTestCases(query, modules, sampleText, vectorResults) {
  if (!GROQ_API_KEY) throw new Error('GROQ_API_KEY is not set')
  const contextText = vectorResults.map((item, idx) => `Context ${idx + 1}: ${item.text}`).join('\n\n')
  const moduleList = modules.map((mod) => `- ${mod.name}: ${mod.description}`).join('\n')
  const prompt = `You are a test case generation engine for an e-commerce portal. Use the following requirement context and the listed modules to write a set of concise, numbered test cases.

Modules:
${moduleList}

User request: ${query}

Relevant context:
${contextText}

Sample requirement content:
${sampleText}

Generate 500 test cases in markdown table format with columns: TC ID | Title | Priority | Preconditions | Steps | Expected Result. Cover positive, negative, boundary, and edge scenarios across all modules.`
  const response = await axios.post(
    `${GROQ_API_BASE}/chat/completions`,
    {
      model: GROQ_LLM_MODEL,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 4096,
      temperature: 0.2
    },
    { headers: { Authorization: `Bearer ${GROQ_API_KEY}`, 'Content-Type': 'application/json' } }
  )
  const raw = response.data
  const content =
    raw?.choices?.[0]?.message?.content ||
    raw?.choices?.[0]?.text ||
    ''
  let json = null
  try {
    json = JSON.parse(content)
  } catch (err) {
    json = null
  }
  return { raw: content, json }
}

export { ingestRequirements, searchSimilarRequirements, generateTestCases }
