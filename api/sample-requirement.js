import fs from 'fs'
import path from 'path'

export default async function handler(req, res) {
  try {
    const filePath = path.join(process.cwd(), 'backend', 'sample-data', 'brd.txt')
    const text = fs.readFileSync(filePath, 'utf-8')
    res.status(200).json({ text })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
}
