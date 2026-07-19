import fs from 'fs'
import os from 'os'
import formidable from 'formidable'
import pdfParse from 'pdf-parse'
import { ingestRequirements } from '../backend/services/rag.js'

export const config = {
  api: {
    bodyParser: false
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
      return res.status(400).json({ success: false, error: 'Missing PDF file upload' })
    }

    let provider = {}
    try {
      provider = JSON.parse(fields.provider?.[0] || '{}')
    } catch (_) {}

    tmpFile = file.filepath
    const buffer = fs.readFileSync(file.filepath)
    const parsed = await pdfParse(buffer)
    const text = parsed.text || ''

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
