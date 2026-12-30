import { document } from './openapi.js'
import parser from '@apidevtools/swagger-parser'
import { writeFile } from 'node:fs/promises'
import { routes } from './routes.js'
const doc = document()
const output = 'packages/contracts/openapi.json'
await writeFile(output, JSON.stringify(doc, null, 2) + '\n')
await parser.validate(output)
console.log(routes.length, 'operations,', Object.keys(doc.paths ?? {}).length, 'paths validated')
