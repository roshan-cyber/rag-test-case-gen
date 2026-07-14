import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { promisify } from 'util'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const readFile = promisify(fs.readFile)
const writeFile = promisify(fs.writeFile)

const modules = JSON.parse(await readFile(path.join(__dirname, '..', 'sample-data', 'modules.json'), 'utf-8'))
const brdText = await readFile(path.join(__dirname, '..', 'sample-data', 'brd.txt'), 'utf-8')

function buildTestCase(moduleItem, index) {
  const id = `${moduleItem.id.toUpperCase()}-${String(index + 1).padStart(3, '0')}`
  return {
    id,
    module: moduleItem.name,
    title: `Validate ${moduleItem.name} functionality ${index + 1}`,
    steps: [
      `Navigate to the ${moduleItem.name} section of the e-commerce portal.`,
      `Perform standard user actions for ${moduleItem.name}.`,
      `Verify expected results based on ${moduleItem.name} requirements.`
    ],
    expected_result: `The ${moduleItem.name} feature works correctly and complies with the BRD acceptance criteria.`
  }
}

const generated = []
for (const moduleItem of modules) {
  for (let i = 0; i < 100; i++) {
    generated.push(buildTestCase(moduleItem, i))
  }
}

const outputJson = path.join(__dirname, '..', 'sample-data', 'generated-test-cases.json')
const outputCsv = path.join(__dirname, '..', 'sample-data', 'generated-test-cases.csv')

await writeFile(outputJson, JSON.stringify(generated, null, 2), 'utf-8')

const csvRows = [
  ['id', 'module', 'title', 'steps', 'expected_result'].join(','),
  ...generated.map((row) => [
    row.id,
    row.module,
    `"${row.title.replace(/"/g, '""')}"`,
    `"${row.steps.join(' | ').replace(/"/g, '""')}"`,
    `"${row.expected_result.replace(/"/g, '""')}"`
  ].join(','))
]
await writeFile(outputCsv, csvRows.join('\n'), 'utf-8')

console.log(`Generated ${generated.length} test cases to:`)
console.log(`- ${outputJson}`)
console.log(`- ${outputCsv}`)
