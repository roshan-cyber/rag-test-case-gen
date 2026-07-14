import { useState } from 'react'
import axios from 'axios'

function parseMarkdownTable(markdown) {
  const lines = markdown
    .trim()
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

  const headerIndex = lines.findIndex((line) => line.includes('|') && line.match(/[A-Za-z]/))
  if (headerIndex === -1 || headerIndex + 1 >= lines.length) {
    return []
  }

  const headerLine = lines[headerIndex]
  const separatorLine = lines[headerIndex + 1]
  if (!separatorLine.includes('|')) {
    return []
  }

  const headers = headerLine
    .split('|')
    .map((h) => h.trim())
    .filter(Boolean)

  const rows = lines.slice(headerIndex + 2)
    .filter((line) => line.includes('|'))
    .map((line) => line.split('|').map((cell) => cell.trim()).filter(() => true))
    .filter((cells) => cells.length >= headers.length)
    .map((cells) => {
      const row = {}
      headers.forEach((header, idx) => {
        row[header] = cells[idx] || ''
      })
      return row
    })

  return rows
}

function App() {
  const [sampleText, setSampleText] = useState('')
  const [query, setQuery] = useState('Using the requirement context below, generate 500 detailed test cases. Return them as a markdown table with columns: TC ID | Title | Priority | Preconditions | Steps | Expected Result. Cover positive, negative, boundary, and edge scenarios.')
  const [generatedOutput, setGeneratedOutput] = useState('')
  const [testCases, setTestCases] = useState([])
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('')

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }
    const formData = new FormData()
    formData.append('file', file)
    setLoading(true)
    setStatus('Uploading and extracting PDF...')
    try {
      const res = await axios.post('/api/upload-pdf', formData)
      if (res.data.success) {
        setSampleText(res.data.text)
        setStatus('PDF extracted successfully')
      } else {
        setStatus(res.data.error || 'Upload failed')
      }
    } catch (err) {
      setStatus(err.message || 'PDF upload error')
    } finally {
      setLoading(false)
    }
  }

  const handleUseSamplePdf = async () => {
    setLoading(true)
    setStatus('Loading backend sample PDF...')
    try {
      const res = await axios.get('/api/sample-pdf')
      if (res.data.success) {
        setSampleText(res.data.text)
        setStatus('Sample PDF loaded successfully')
      } else {
        setStatus(res.data.error || 'Sample PDF load failed')
      }
    } catch (err) {
      setStatus(err.message || 'Sample PDF request error')
    } finally {
      setLoading(false)
    }
  }

  const handleGenerate = async () => {
    setLoading(true)
    setStatus('Generating test cases...')
    try {
      const res = await axios.post('/api/generate', {
        query,
        sampleText
      })
      const raw = res.data.output?.raw || ''
      setGeneratedOutput(raw)
      const parsed = parseMarkdownTable(raw)
      setTestCases(parsed)
      setStatus('Generated successfully')
    } catch (err) {
      setStatus(err.message || 'Generation error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="app-shell">
      <header>
        <h1>RAG E-Commerce Test Case Generator</h1>
      </header>
      <main>
        <section className="panel">
          <h2>Inputs</h2>
          <label>
            Upload BRD PDF
            <input type="file" accept="application/pdf" onChange={handleFileUpload} />
          </label>
          <button onClick={handleUseSamplePdf} disabled={loading} style={{ marginTop: '0.5rem' }}>
            {loading ? 'Loading…' : 'Use Backend Sample PDF'}
          </button>
          <label>
            User Request
            <textarea value={query} onChange={(e) => setQuery(e.target.value)} rows={3} />
          </label>
          <label>
            Sample Requirement Text
            <textarea value={sampleText} readOnly rows={8} />
          </label>
          <button onClick={handleGenerate} disabled={loading}>
            {loading ? 'Generating…' : 'Generate Test Cases'}
          </button>
          <div className="status">{status}</div>
        </section>
        <section className="panel">
          <h2>Generated Test Cases</h2>
          {testCases.length === 0 && !generatedOutput ? (
            <p>No test cases generated yet.</p>
          ) : testCases.length > 0 ? (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>TC ID</th>
                    <th>Title</th>
                    <th>Priority</th>
                    <th>Preconditions</th>
                    <th>Steps</th>
                    <th>Expected Result</th>
                  </tr>
                </thead>
                <tbody>
                  {testCases.map((tc, index) => (
                    <tr key={`${tc['TC ID'] || index}`}>
                      <td>{tc['TC ID']}</td>
                      <td>{tc.Title}</td>
                      <td>{tc.Priority}</td>
                      <td>{tc.Preconditions}</td>
                      <td>{tc.Steps}</td>
                      <td>{tc['Expected Result']}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <pre className="output-block">{generatedOutput}</pre>
          )}
        </section>
      </main>
    </div>
  )
}

export default App
