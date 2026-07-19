import { useMemo, useState } from 'react'
import axios from 'axios'

const FLOW_STEPS = [
  'Upload & Parse Document',
  'Extract Requirement Text',
  'Chunk & Embed Context',
  'Semantic Retrieval',
  'LLM Response Generation'
]

const API_BASE = import.meta.env.VITE_API_BASE || '/api'

const EMBEDDING_MODELS = []
const LLM_PROVIDERS = ['groq', 'anthropic', 'openai']
const LLM_MODELS = {
  groq: [
    'llama-3.3-70b-versatile',
    'llama-3.1-8b-instant',
    'llama-3.3-70b-specdec',
    'deepseek-r1-distill-llama-70b'
  ],
  anthropic: ['claude-3-5-sonnet-latest', 'claude-3-opus-latest'],
  openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini']
}
const DEFAULT_PROVIDER = {
  llmProvider: 'groq',
  groqApiKey: '',
  groqApiBase: 'https://api.groq.com/openai/v1',
  groqLlmModel: 'llama-3.3-70b-versatile',
  llmModel: 'llama-3.3-70b-versatile',
  pineconeApiKey: '',
  pineconeIndex: 'rag-test-cases'
}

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
  const [query, setQuery] = useState('')
  const [generatedOutput, setGeneratedOutput] = useState('')
  const [testCases, setTestCases] = useState([])
  const [retrievalContext, setRetrievalContext] = useState([])
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('Ready to process a BRD PDF or sample requirements.')
  const [setupOpen, setSetupOpen] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState('')
  const [connectionValidated, setConnectionValidated] = useState(false)
  const [selectedFileName, setSelectedFileName] = useState('No file selected')
  const [provider, setProvider] = useState(DEFAULT_PROVIDER)
  const [testing, setTesting] = useState(false)
  const [pipelineStep, setPipelineStep] = useState(0)

  const handleFileUpload = async (event) => {
    if (!connectionValidated) {
      setStatus('Please open Setup, test your connection, and confirm it before uploading a document.')
      return
    }

    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    setSelectedFileName(file.name)
    const formData = new FormData()
    formData.append('file', file)
    formData.append('provider', JSON.stringify(provider))
    setLoading(true)
    setPipelineStep(1)
    setStatus('Uploading and parsing document...')
    try {
      setPipelineStep(2)
      setStatus('Extracting requirement text...')
      const res = await axios.post(`${API_BASE}/upload-pdf`, formData, { timeout: 120000 })
      if (res.data.success) {
        setSampleText(res.data.text)
        setRetrievalContext([])
        setPipelineStep(3)
        setStatus('Chunking and embedding into Pinecone...')
        setTimeout(() => {
          setPipelineStep(0)
          setStatus(`Document indexed (${res.data.chunksIngested || 0} chunks). Ready for questions.`)
        }, 600)
      } else {
        setPipelineStep(0)
        setStatus(res.data.error || 'Upload failed')
      }
    } catch (err) {
      setPipelineStep(0)
      setStatus(err.code === 'ECONNABORTED'
        ? 'Upload timed out. The file may be too large or the server is cold-starting.'
        : err.response?.data?.error || err.message || 'PDF upload error')
    } finally {
      setLoading(false)
    }
  }

  const handleGenerate = async () => {
    if (!connectionValidated) {
      throw new Error('Please test and validate your setup before generating test cases.')
    }

    setLoading(true)
    setPipelineStep(4)
    setStatus('Searching for relevant context...')
    try {
      if (provider.llmProvider !== 'groq') {
        throw new Error('Only Groq is enabled in this build. Please keep the LLM provider set to Groq for now.')
      }

      const res = await axios.post(`${API_BASE}/generate`, {
        query,
        provider
      }, { timeout: 120000 })
      setPipelineStep(5)
      setStatus('Generating response with LLM...')
      const raw = res.data.output?.raw || ''
      const retrieval = res.data.retrieval || []
      setGeneratedOutput(raw)
      setRetrievalContext(retrieval)
      const parsed = parseMarkdownTable(raw)
      setTestCases(parsed)
      setPipelineStep(0)
      setStatus(`Response generated using ${retrieval.length} retrieved context blocks.`)
    } catch (err) {
      setPipelineStep(0)
      setStatus(err.code === 'ECONNABORTED'
        ? 'Generation request timed out. Try a shorter document or simpler query.'
        : err.response?.data?.error || err.message || 'Generation error')
    } finally {
      setLoading(false)
    }
  }

  const handleTestConnection = async () => {
    if (provider.llmProvider !== 'groq') {
      setConnectionStatus('Only Groq is enabled in this build. Please select Groq from the dropdown for now.')
      return
    }

    if (!provider.groqApiKey || !provider.pineconeApiKey) {
      setConnectionStatus('Please enter both your Groq API Key and Pinecone API Key before testing.')
      return
    }

    setTesting(true)
    setConnectionStatus('Testing your Groq and Pinecone configuration...')
    try {
      await axios.post(`${API_BASE}/generate`, {
        query: 'Test connection only',
        provider
      }, { timeout: 60000 })
      setConnectionStatus('Connection successful. Groq and Pinecone are configured correctly.')
      setConnectionValidated(true)
      setSetupOpen(false)
    } catch (error) {
      const msg = error.code === 'ECONNABORTED'
        ? 'Request timed out after 60s. The server may be cold-starting or the API keys may be invalid.'
        : error.response?.data?.error || error.message || 'Connection test failed'
      setConnectionStatus(msg)
    } finally {
      setTesting(false)
    }
  }

  const setupSummary = useMemo(() => {
    return 'Enter your API keys, choose your provider and model, then validate the connection before you upload a document.'
  }, [])

  return (
    <div className="app-shell">
      <header className="hero-header">
        <div>
          <p className="eyebrow">Enterprise QA Workflow</p>
          <h1>RAG Test Case Generator</h1>
        </div>
        <div className="hero-actions">
          <div className="hero-pill">End-to-end retrieval + generation pipeline</div>
          <button className="setup-trigger" onClick={() => setSetupOpen((current) => !current)}>
            ⚙️ Setup
          </button>
        </div>
      </header>

      {setupOpen && (
        <div className="drawer-backdrop" onClick={() => setSetupOpen(false)} />
      )}

      {setupOpen && (
        <aside className="setup-drawer">
          <div className="panel-header">
            <h2>Setup</h2>
            <button className="close-drawer" onClick={() => setSetupOpen(false)}>✕</button>
          </div>

          <div className="setup-grid">
            <label>
              LLM Provider
              <select
                value={provider.llmProvider}
                onChange={(e) => {
                  const nextProvider = e.target.value
                  setProvider((current) => ({
                    ...current,
                    llmProvider: nextProvider,
                    llmModel: LLM_MODELS[nextProvider]?.[0] || ''
                  }))
                }}
              >
                {LLM_PROVIDERS.map((providerName) => (
                  <option key={providerName} value={providerName}>{providerName}</option>
                ))}
              </select>
            </label>
            <label>
              LLM Model
              <select
                value={provider.llmModel}
                onChange={(e) => setProvider((current) => ({ ...current, llmModel: e.target.value, groqLlmModel: e.target.value }))}
              >
                {(LLM_MODELS[provider.llmProvider] || []).map((model) => (
                  <option key={model} value={model}>{model}</option>
                ))}
              </select>
            </label>
            <label>
              {((name) => ({ groq: 'Groq', anthropic: 'Anthropic', openai: 'OpenAI' })[name] || name)(provider.llmProvider)} API Key
              <input
                type="password"
                value={provider.groqApiKey}
                onChange={(e) => setProvider((current) => ({ ...current, groqApiKey: e.target.value }))}
                placeholder={`Enter your ${provider.llmProvider} API key`}
                
              />
            </label>
            <label>
              Pinecone API Key
              <input
                type="password"
                value={provider.pineconeApiKey}
                onChange={(e) => setProvider((current) => ({ ...current, pineconeApiKey: e.target.value }))}
                placeholder="Get a free key at app.pinecone.io"
                
              />
            </label>
            <label>
              Pinecone Index Name
              <input
                type="text"
                value={provider.pineconeIndex}
                onChange={(e) => setProvider((current) => ({ ...current, pineconeIndex: e.target.value }))}
                placeholder="rag-test-cases"
                
              />
            </label>
          </div>

            <div className="setup-actions">
              <button onClick={handleTestConnection} disabled={testing}>
                {testing ? 'Testing…' : 'Test Connection'}
              </button>
              <div className="status">{connectionStatus || setupSummary}</div>
            </div>
          </aside>
        )}

      <main className="app-grid">
        <section className="panel">
          <div className="panel-header">
            <h2>Pipeline Overview</h2>
            <span className="panel-badge">Live RAG Flow</span>
          </div>

          <div className="flow-grid">
            {FLOW_STEPS.map((step, index) => (
              <div className={`flow-card${pipelineStep === index + 1 ? ' flow-card--active' : ''}${pipelineStep > index + 1 ? ' flow-card--done' : ''}`} key={step}>
                <div className="flow-step">0{index + 1}</div>
                <div className="flow-title">{step}</div>
              </div>
            ))}
          </div>

          <div className="form-stack">
            <div className="step-meta">
              <span>1. Configure providers</span>
              <span>2. Upload document</span>
              <span>3. Run generation</span>
            </div>

            <div className="upload-card">
              <label className="upload-label">Upload BRD Document</label>
              {connectionValidated ? (
                <label className="upload-button">
                  Choose File
                  <input
                    className="hidden-upload-input"
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,text/plain,application/pdf"
                    onChange={handleFileUpload}
                  />
                </label>
              ) : (
                <div className="upload-disabled-hint">
                  Complete Setup → Test Connection first, then upload.
                </div>
              )}
              <div className="field-note">{selectedFileName}</div>
              <div className="field-note">Supports PDF, DOCX, and TXT.</div>
            </div>

            <label>
              Requirement Context
              <textarea value={sampleText} onChange={(e) => setSampleText(e.target.value)} rows={8} />
            </label>
            <label>
              User Request
              <textarea
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                rows={3}
                placeholder="Ask anything about the uploaded document, e.g. 'Generate 500 test cases as a markdown table', 'What are the payment requirements?', 'Summarize the non-functional requirements'"
              />
            </label>
            <button onClick={handleGenerate} disabled={loading || !query.trim()}>
              {loading ? 'Generating…' : 'Ask'}
            </button>
            <div className="status">{status}</div>
          </div>
        </section>

        <section className="panel panel-wide">
          <div className="panel-header">
            <h2>Response</h2>
            <span className="panel-badge">LLM Output</span>
          </div>

          {testCases.length === 0 && !generatedOutput ? (
            <p className="empty-state">No response yet. Upload a document and ask a question.</p>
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
