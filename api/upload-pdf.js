import fs from 'fs'
import os from 'os'
import path from 'path'
import formidable from 'formidable'
import pdfParse from 'pdf-parse'
import mammoth from 'mammoth'
import { ingestRequirements } from '../backend/services/rag.js'

export const config = {
  api: {
    bodyParser: false
  }
}

async function extractDocumentText(filePath, originalFilename = '', mimeType = '') {
  const normalizedName = (originalFilename || '').toLowerCase()
  const normalizedMime = (mimeType || '').toLowerCase()
  const ext = path.extname(normalizedName)

  if (normalizedMime.includes('pdf') || ext === '.pdf') {
    const buffer = fs.readFileSync(filePath)
    const parsed = await pdfParse(buffer)
    return parsed.text || ''
  }

  if (normalizedMime.includes('wordprocessingml') || ext === '.docx' || ext === '.doc') {
    const result = await mammoth.extractRawText({ path: filePath })
    return result.value || ''
  }

  if (normalizedMime.startsWith('text/') || ext === '.txt' || ext === '.md') {
    return fs.readFileSync(filePath, 'utf-8')
  }

  try {
    return fs.readFileSync(filePath, 'utf-8')
  } catch {
    throw new Error(`Unsupported file type: ${ext || mimeType}`)
  }
}

export default async function handler(req, res) {
  const tmpDir = os.tmpdir()
  let tmpFile = null
  try {
    const form = formidable({
      multiples: false,
      maxFileSize: 50 * 1024 * 1024,
      uploadDir: tmpDir,
      keepExtensions: true
    })
    const [fields, files] = await form.parse(req)

    const file = files.file?.[0] || files.upload?.[0] || Object.values(files)[0]?.[0]
    if (!file) {
      return res.status(400).json({ success: false, error: 'Missing file upload' })
    }

    let provider = {}
    try {
      provider = JSON.parse(fields.provider?.[0] || '{}')
    } catch (_) {}

    tmpFile = file.filepath
    const text = await extractDocumentText(file.filepath, file.originalFilename || '', file.mimetype || '')

    let chunksIngested = 0
    if (text.trim()) {
      chunksIngested = await ingestRequirements(text, provider)
    }

    return res.status(200).json({ success: true, text, chunksIngested })
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message })
  } finally {
    if (tmpFile && fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile)
    }
  }
}
