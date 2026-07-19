import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import formidable from 'formidable'
import pdfParse from 'pdf-parse'
import mammoth from 'mammoth'
import { ingestRequirements, searchSimilarRequirements, generateTestCases } from './services/rag.js'

dotenv.config()
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const app = express()
const port = process.env.PORT || 8001

app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))

const loadedGroqKey = !!process.env.GROQ_API_KEY
const loadedPineconeKey = !!process.env.PINECONE_API_KEY
console.log(`GROQ_API_KEY loaded: ${loadedGroqKey}`)
console.log(`PINECONE_API_KEY loaded: ${loadedPineconeKey}`)

async function extractDocumentText(filePath, originalFilename = '', mimeType = '') {
  const normalizedName = (originalFilename || '').toLowerCase()
  const normalizedMime = (mimeType || '').toLowerCase()
  const ext = path.extname(normalizedName)

  if (normalizedMime.includes('pdf') || ext === '.pdf') {
    const buffer = fs.readFileSync(filePath)
    const parsed = await pdfParse(buffer)
    return parsed.text || ''
  }

  if (normalizedMime.includes('wordprocessingml') || ext === '.docx') {
    const result = await mammoth.extractRawText({ path: filePath })
    return result.value || ''
  }

  if (normalizedMime.startsWith('text/') || ext === '.txt' || ext === '.md') {
    return fs.readFileSync(filePath, 'utf-8')
  }

  // Fallback for plain-text uploads where the MIME type is missing or generic.
  try {
    return fs.readFileSync(filePath, 'utf-8')
  } catch {
    throw new Error('Unsupported document format. Please upload a PDF, DOCX, or TXT file.')
  }
}

app.get('/api/modules', (req, res) => {
  const modules = JSON.parse(fs.readFileSync(path.join(__dirname, 'sample-data', 'modules.json'), 'utf-8'))
  res.json(modules)
})

app.get('/api/sample-requirement', (req, res) => {
  try {
    const text = fs.readFileSync(path.join(__dirname, 'sample-data', 'brd.txt'), 'utf-8')
    res.json({ text })
  } catch (error) {
    res.json({ text: '' })
  }
})

app.get('/api/sample-pdf', async (req, res) => {
  try {
    const filePath = path.join(__dirname, 'sample-data', 'Ecommerce_Requirements_Document.pdf')
    const buffer = fs.readFileSync(filePath)
    const parsed = await pdfParse(buffer)
    res.json({ success: true, text: parsed.text || '' })
  } catch (error) {
    console.error('Sample PDF parse error:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})

app.post('/api/upload-pdf', (req, res) => {
  const form = formidable({ multiples: false, maxFileSize: 50 * 1024 * 1024, keepExtensions: true })
  form.parse(req, async (err, fields, files) => {
    console.log('upload parse err', err)
    console.log('upload parse fields', fields)
    console.log('upload parse files', JSON.stringify(files, null, 2))
    if (err) {
      console.error(err)
      return res.status(500).json({ success: false, error: err.message })
    }

    // formidable v3 always stores files as arrays, even with multiples: false
    let file = (files.file && files.file[0]) || (files.upload && files.upload[0]) || Object.values(files)[0]?.[0]
    if (!file) {
      return res.status(400).json({ success: false, error: 'Missing PDF file upload', details: { files } })
    }

    const filePath = file.filepath || file.newFilename
    const originalFilename = file.originalFilename || file.newFilename || ''
    const mimeType = file.mimetype || ''
    if (!filePath) {
      console.error('Unable to resolve uploaded file path', file)
      return res.status(500).json({ success: false, error: 'Unable to resolve uploaded file path', details: { file } })
    }

    try {
      const text = await extractDocumentText(filePath, originalFilename, mimeType)
      res.json({ success: true, text })
    } catch (parseError) {
      console.error(parseError)
      res.status(500).json({ success: false, error: parseError.message })
    }
  })
})

app.post('/api/ingest', async (req, res) => {
  try {
    const { text } = req.body
    await ingestRequirements(text)
    res.json({ success: true })
  } catch (error) {
    console.error(error)
    res.status(500).json({ success: false, error: error.message })
  }
})

app.post('/api/generate', async (req, res) => {
  try {
    const { query, sampleText, provider } = req.body
    const modules = JSON.parse(fs.readFileSync(path.join(__dirname, 'sample-data', 'modules.json'), 'utf-8'))

    if (sampleText && sampleText.trim()) {
      await ingestRequirements(sampleText, provider)
    }

    const vectorResults = await searchSimilarRequirements(query, provider)
    const output = await generateTestCases(query, modules, sampleText, vectorResults, provider)
    res.json({ success: true, output, retrieval: vectorResults })
  } catch (error) {
    console.error(error)
    res.status(500).json({ success: false, error: error.message })
  }
})

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`)
})
