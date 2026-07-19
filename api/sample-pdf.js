import fs from 'fs'
import path from 'path'
import pdfParse from 'pdf-parse'

export default async function handler(req, res) {
  try {
    const filePath = path.join(process.cwd(), 'backend', 'sample-data', 'Ecommerce_Requirements_Document.pdf')
    const buffer = fs.readFileSync(filePath)
    const parsed = await pdfParse(buffer)
    res.status(200).json({ success: true, text: parsed.text || '' })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
}
