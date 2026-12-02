import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import sirv from 'sirv'
import { createOfficialMonitor } from './officialMonitor.ts'

export function createProductionServer({
  distDir,
  ...monitorOptions
}: Parameters<typeof createOfficialMonitor>[0] & { distDir: string }) {
  if (!existsSync(join(distDir, 'index.html'))) {
    throw new Error('JiranAI production files are missing. Run npm run build before npm start.')
  }

  const staticFiles = sirv(distDir, { etag: true })
  const monitor = createOfficialMonitor(monitorOptions)
  const server = createServer((request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff')
    if (monitor.serve(request, response)) return

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' })
      response.end()
      return
    }

    if (request.url?.split('?')[0] === '/healthz') {
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      response.end(JSON.stringify({ status: 'ok' }))
      return
    }

    staticFiles(request, response, () => {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      response.end('Not found')
    })
  })

  server.once('listening', () => void monitor.start())
  server.once('close', monitor.stop)
  return server
}
