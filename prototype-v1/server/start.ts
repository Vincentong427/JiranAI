import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { officialSourceIds } from '../shared/officialUpdates.ts'
import { createProductionServer } from './httpServer.ts'

const port = Number(process.env.PORT ?? '4173')
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.')
}

const names = (process.env.JIRANAI_SOURCES ?? 'council,national').split(',').map((name) => name.trim()).filter(Boolean)
const enabledSources = officialSourceIds.filter((id) => names.includes(id))
const unknown = names.filter((name) => !enabledSources.some((id) => id === name))
if (unknown.length) throw new Error('Unknown JIRANAI_SOURCES value: ' + unknown.join(', '))

const distDir = fileURLToPath(new URL('../dist/', import.meta.url))
const cacheDir = process.env.JIRANAI_CACHE_DIR
  ? resolve(process.env.JIRANAI_CACHE_DIR)
  : fileURLToPath(new URL('../.jiranai-cache/production/', import.meta.url))
const host = process.env.HOST || '0.0.0.0'
const server = createProductionServer({ distDir, cacheDir, enabledSources })

server.listen(port, host, () => {
  console.log('JiranAI is listening on ' + host + ':' + port + '.')
})

function shutdown() {
  server.close()
}

process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)
