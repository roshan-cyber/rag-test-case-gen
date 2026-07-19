import dotenv from 'dotenv'
import axios from 'axios'
import { embedText, upsertVectors, queryVectors } from './vectorStore.js'

dotenv.config()

const DEFAULT_PROVIDER_CONFIG = {
  groqApiKey: process.env.GROQ_API_KEY,
  groqApiBase: process.env.GROQ_API_BASE || 'https://api.groq.com/openai/v1',
  groqLlmModel: process.env.GROQ_LLM_MODEL || 'llama-3.3-70b-versatile',
  pineconeApiKey: process.env.PINECONE_API_KEY || '',
  pineconeIndex: process.env.PINECONE_INDEX || 'rag-test-cases',
  pineconeNamespace: process.env.PINECONE_NAMESPACE || 'default'
}

function resolveProviderConfig(providerConfig = {}) {
  return {
    ...DEFAULT_PROVIDER_CONFIG,
    ...providerConfig,
    groqApiKey: providerConfig.groqApiKey || DEFAULT_PROVIDER_CONFIG.groqApiKey,
    pineconeApiKey: providerConfig.pineconeApiKey || DEFAULT_PROVIDER_CONFIG.pineconeApiKey,
    pineconeIndex: providerConfig.pineconeIndex || DEFAULT_PROVIDER_CONFIG.pineconeIndex,
    pineconeNamespace: providerConfig.pineconeNamespace || DEFAULT_PROVIDER_CONFIG.pineconeNamespace,
    groqApiBase: providerConfig.groqApiBase || DEFAULT_PROVIDER_CONFIG.groqApiBase,
    groqLlmModel: providerConfig.groqLlmModel || DEFAULT_PROVIDER_CONFIG.groqLlmModel
  }
}

function chunkText(text, chunkSize = 500, overlap = 100) {
  const words = text.split(/\s+/)
  const chunks = []
  for (let i = 0; i < words.length; i += chunkSize - overlap) {
    chunks.push(words.slice(i, i + chunkSize).join(' '))
  }
  return chunks.filter(c => c.trim().length > 0)
}

function normalizeChunk(chunk) {
  return chunk.replace(/\s+/g, ' ').trim()
}

async function ingestRequirements(text, providerConfig = {}) {
  if (!text || !text.trim()) {
    return 0
  }

  const config = resolveProviderConfig(providerConfig)
  if (!config.pineconeApiKey) {
    throw new Error('PINECONE_API_KEY is not set. Please add it in Setup or in your .env file. Get a free key at https://app.pinecone.io')
  }

  const chunks = chunkText(text)
  const vectors = []

  for (let i = 0; i < chunks.length; i++) {
    const normalizedChunk = normalizeChunk(chunks[i])
    if (!normalizedChunk) continue
    const embedding = await embedText(normalizedChunk, config)
    vectors.push({
      id: `chunk-${Date.now()}-${i}`,
      values: embedding,
      metadata: { text: normalizedChunk }
    })
  }

  if (vectors.length > 0) {
    await upsertVectors(vectors, config)
  }

  console.log(`Ingested ${vectors.length} chunks into Pinecone index "${config.pineconeIndex}"`)
  return vectors.length
}

async function searchSimilarRequirements(query, providerConfig = {}) {
  const config = resolveProviderConfig(providerConfig)
  if (!config.pineconeApiKey) return []

  const queryEmbedding = await embedText(query, config, 'query')
  const results = await queryVectors(queryEmbedding, 5, config)
  return results
}

async function generateResponse(query, modules, sampleText, vectorResults, providerConfig = {}) {
  const config = resolveProviderConfig(providerConfig)
  if (!config.groqApiKey) throw new Error('GROQ_API_KEY is not set. Please add it in Setup or in your .env file.')
  const contextText = vectorResults.map((item, idx) => `Context ${idx + 1}: ${item.text}`).join('\n\n')
  const wantsTestCases = /test\s*case/i.test(query)
  let prompt
  if (wantsTestCases) {
    const moduleList = modules.map((mod) => `- ${mod.name}: ${mod.description}`).join('\n')
    prompt = `You are a test case generation engine. Use the requirement context below to generate test cases.

Modules:
${moduleList}

Retrieved context:
${contextText}

User request: ${query}

Generate test cases in markdown table format with columns: TC ID | Title | Priority | Preconditions | Steps | Expected Result. Cover positive, negative, boundary, and edge scenarios.`
  } else {
    prompt = `You are a helpful document assistant. Answer the user's question using ONLY the retrieved context below. Do NOT generate test cases unless explicitly asked. Be concise and accurate.

Retrieved context:
${contextText}

User question: ${query}`
  }
  try {
    const response = await axios.post(
      `${config.groqApiBase}/chat/completions`,
      {
        model: config.groqLlmModel,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 4096,
        temperature: 0.2
      },
      { headers: { Authorization: `Bearer ${config.groqApiKey}`, 'Content-Type': 'application/json' } }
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
  } catch (err) {
    const status = err.response?.status
    if (status === 401) throw new Error('Groq API key is invalid (401 Unauthorized). Please check your Groq API key in Setup.')
    if (status === 429) throw new Error('Groq API rate limit exceeded (429). Please wait and try again.')
    throw new Error(`LLM generation failed: ${err.message}`)
  }
}

export { ingestRequirements, searchSimilarRequirements, generateResponse as generateTestCases }
