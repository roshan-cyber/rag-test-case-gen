import { Pinecone } from '@pinecone-database/pinecone'

let pineconeClient = null
let pineconeIndex = null

const EMBEDDING_MODEL = 'multilingual-e5-large'
const EMBEDDING_DIMENSION = 1024

function getPineconeConfig(pineconeConfig = {}) {
  return {
    apiKey: pineconeConfig.pineconeApiKey || process.env.PINECONE_API_KEY || '',
    indexName: pineconeConfig.pineconeIndex || process.env.PINECONE_INDEX || 'rag-test-cases',
    namespace: pineconeConfig.pineconeNamespace || process.env.PINECONE_NAMESPACE || 'default'
  }
}

async function initPinecone(pineconeConfig = {}) {
  const config = getPineconeConfig(pineconeConfig)
  if (!config.apiKey) {
    throw new Error('PINECONE_API_KEY is not set. Please add it in Setup or in your .env file.')
  }

  if (!pineconeClient) {
    pineconeClient = new Pinecone({ apiKey: config.apiKey })
  }

  pineconeIndex = pineconeClient.index(config.indexName)
  return pineconeIndex
}

async function embedText(text, pineconeConfig = {}, inputType = 'passage') {
  const config = getPineconeConfig(pineconeConfig)
  if (!config.apiKey) {
    throw new Error('PINECONE_API_KEY is not set. Please add it in Setup or in your .env file.')
  }

  if (!pineconeClient) {
    pineconeClient = new Pinecone({ apiKey: config.apiKey })
  }

  try {
    const input = Array.isArray(text) ? text : [text]
    const result = await pineconeClient.inference.embed({
      model: EMBEDDING_MODEL,
      inputs: input,
      parameters: { input_type: inputType }
    })
    const embeddings = result.data.map(d => d.values)
    return Array.isArray(text) ? embeddings : embeddings[0]
  } catch (err) {
    const status = err.response?.status
    if (status === 401) throw new Error('Pinecone API key is invalid (401 Unauthorized). Please check your Pinecone API key in Setup.')
    throw new Error(`Pinecone embedding failed: ${err.message}`)
  }
}

async function upsertVectors(vectors, pineconeConfig = {}) {
  const config = getPineconeConfig(pineconeConfig)
  const index = await initPinecone(pineconeConfig)
  const ns = index.namespace(config.namespace)

  const batchSize = 100
  for (let i = 0; i < vectors.length; i += batchSize) {
    const batch = vectors.slice(i, i + batchSize)
    await ns.upsert({ records: batch })
  }

  return vectors.length
}

async function queryVectors(queryVector, topK = 5, pineconeConfig = {}) {
  const config = getPineconeConfig(pineconeConfig)
  const index = await initPinecone(pineconeConfig)
  const ns = index.namespace(config.namespace)

  const results = await ns.query({
    vector: queryVector,
    topK,
    includeMetadata: true
  })

  return (results.matches || []).map(match => ({
    text: match.metadata?.text || '',
    score: match.score || 0
  }))
}

async function deleteAllVectors(pineconeConfig = {}) {
  const config = getPineconeConfig(pineconeConfig)
  const index = await initPinecone(pineconeConfig)
  const ns = index.namespace(config.namespace)
  await ns.deleteAll()
}

export { embedText, upsertVectors, queryVectors, deleteAllVectors, getPineconeConfig, EMBEDDING_MODEL, EMBEDDING_DIMENSION }
