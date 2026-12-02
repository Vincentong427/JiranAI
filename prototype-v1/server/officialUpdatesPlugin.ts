import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Plugin, PreviewServer, ViteDevServer } from 'vite'
import { officialSources, officialUpdatesPath, sourceCheckMinutes } from '../shared/officialUpdates.ts'
import type { OfficialUpdates, SourceSnapshot } from '../shared/officialUpdates.ts'
import { muarPowerSearch, readCouncilNotices, readPowerNotices } from './muarSources.ts'
import { readNationalNotices } from './nadmaSource.ts'

function initialSource(): SourceSnapshot {
  return { status: 'checking', lastSuccess: null, items: [] }
}

async function fetchPage(url: string | URL, signal: AbortSignal) {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
    headers: { Accept: 'text/html' },
  })

  if (!response.ok) throw new Error('HTTP ' + response.status)
  return response.text()
}

function attachMonitor(server: ViteDevServer | PreviewServer) {
  const cacheDir = join(server.config.root, '.jiranai-cache')
  const cacheFile = join(cacheDir, 'official-updates.json')
  const tempFile = join(cacheDir, 'official-updates-' + process.pid + '.tmp')
  const controller = new AbortController()
  let snapshot: OfficialUpdates = {
    power: initialSource(),
    council: initialSource(),
    national: initialSource(),
  }
  let timer: ReturnType<typeof setTimeout> | undefined

  async function refresh() {
    const sources = [
      ['power', muarPowerSearch(Date.now()), readPowerNotices],
      ['council', officialSources.council.url, readCouncilNotices],
      ['national', officialSources.national.url, readNationalNotices],
    ] as const
    const results = await Promise.allSettled(sources.map(async ([, url, parse]) =>
      parse(await fetchPage(url, controller.signal)),
    ))
    if (controller.signal.aborted) return

    for (const [index, [id]] of sources.entries()) {
      const result = results[index]
      if (result.status === 'fulfilled') {
        snapshot[id] = { status: 'ready', lastSuccess: new Date().toISOString(), items: result.value }
      } else {
        snapshot[id] = { ...snapshot[id], status: 'failed' }
        server.config.logger.warn('JiranAI could not update ' + officialSources[id].name + ': ' + String(result.reason))
      }
    }

    try {
      await mkdir(cacheDir, { recursive: true })
      await writeFile(tempFile, JSON.stringify(snapshot), 'utf8')
      await rename(tempFile, cacheFile)
    } catch (error) {
      server.config.logger.warn('JiranAI could not save the official updates cache: ' + String(error))
    }

    if (!controller.signal.aborted) {
      timer = setTimeout(() => void refresh(), sourceCheckMinutes * 60_000)
    }
  }

  async function start() {
    try {
      const cached = JSON.parse(await readFile(cacheFile, 'utf8')) as OfficialUpdates
      for (const id of ['power', 'council', 'national'] as const) {
        if (Array.isArray(cached[id]?.items)) snapshot[id] = { ...cached[id], status: 'checking' }
      }
    } catch {
      // A first run or unreadable cache can start directly from the official sites.
    }

    if (!controller.signal.aborted) await refresh()
  }

  server.middlewares.use((request, response, next) => {
    if (request.url?.split('?')[0] !== officialUpdatesPath) {
      next()
      return
    }

    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET' })
      response.end()
      return
    }

    const now = new Date().toISOString()
    const body: OfficialUpdates = {
      ...snapshot,
      power: {
        ...snapshot.power,
        items: snapshot.power.items.filter((item) => item.kind === 'power' && item.endsAt > now),
      },
    }

    response.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    response.end(JSON.stringify(body))
  })

  server.httpServer?.once('close', () => {
    controller.abort()
    clearTimeout(timer)
  })
  void start()
}

export function officialUpdatesPlugin(): Plugin {
  return {
    name: 'jiranai-official-updates',
    configureServer: attachMonitor,
    configurePreviewServer: attachMonitor,
  }
}
