import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { officialSources, officialSourceIds, officialUpdatesPath, sourceCheckMinutes } from '../shared/officialUpdates.ts'
import type { OfficialSourceId, OfficialUpdates, SourceSnapshot } from '../shared/officialUpdates.ts'
import { muarPowerSearch, readCouncilNotices, readPowerNotices } from './muarSources.ts'
import { readNationalNotices } from './nadmaSource.ts'
import { fetchOfficialPage, SourceRequestError } from './sourceFetch.ts'

const unknownOutageWindowMs = 24 * 60 * 60 * 1_000

export function createOfficialMonitor({
  cacheDir,
  enabledSources = officialSourceIds,
  warn = console.warn,
}: {
  cacheDir: string
  enabledSources?: readonly OfficialSourceId[]
  warn?: (message: string) => void
}) {
  const cacheFile = join(cacheDir, 'official-updates.json')
  const tempFile = join(cacheDir, 'official-updates-' + process.pid + '.tmp')
  const controller = new AbortController()
  const enabled = new Set(enabledSources)
  const initialSource = (id: OfficialSourceId): SourceSnapshot => ({
    status: enabled.has(id) ? 'checking' : 'disabled',
    lastSuccess: null,
    items: [],
  })
  const snapshot: OfficialUpdates = {
    power: initialSource('power'),
    council: initialSource('council'),
    national: initialSource('national'),
  }
  let timer: ReturnType<typeof setTimeout> | undefined

  async function refresh() {
    const sources = [
      ['power', muarPowerSearch(Date.now()), readPowerNotices],
      ['council', officialSources.council.url, readCouncilNotices],
      ['national', officialSources.national.url, readNationalNotices],
    ] as const
    const activeSources = sources.filter(([id]) => enabled.has(id))
    await Promise.all(activeSources.map(async ([id, url, parse]) => {
      try {
        const items = parse(await fetchOfficialPage(url, controller.signal))
        if (!controller.signal.aborted) {
          snapshot[id] = { status: 'ready', lastSuccess: new Date().toISOString(), items }
        }
      } catch (error) {
        if (controller.signal.aborted) return
        snapshot[id] = {
          ...snapshot[id],
          status: 'failed',
          failure: error instanceof SourceRequestError ? error.failure : 'format',
        }
        warn('JiranAI could not update ' + officialSources[id].name + ': ' + String(error))
      }
    }))
    if (controller.signal.aborted) return

    try {
      await mkdir(cacheDir, { recursive: true })
      await writeFile(tempFile, JSON.stringify(snapshot), 'utf8')
      await rename(tempFile, cacheFile)
    } catch (error) {
      warn('JiranAI could not save the official updates cache: ' + String(error))
    }

    if (!controller.signal.aborted) {
      timer = setTimeout(() => void refresh(), sourceCheckMinutes * 60_000)
    }
  }

  async function start() {
    if (!enabled.size) return
    try {
      const cached = JSON.parse(await readFile(cacheFile, 'utf8')) as OfficialUpdates
      for (const id of enabled) {
        if (Array.isArray(cached[id]?.items)) snapshot[id] = { ...cached[id], status: 'checking' }
      }
    } catch {
      // A first run or unreadable cache can start directly from the official sites.
    }

    if (!controller.signal.aborted) await refresh()
  }

  function stop() {
    controller.abort()
    clearTimeout(timer)
  }

  function serve(request: IncomingMessage, response: ServerResponse) {
    if (request.url?.split('?')[0] !== officialUpdatesPath) return false

    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET' })
      response.end()
      return true
    }

    const now = Date.now()
    const body: OfficialUpdates = {
      ...snapshot,
      power: {
        ...snapshot.power,
        items: snapshot.power.items.filter((item) =>
          item.kind === 'power'
          && (item.endsAt ? Date.parse(item.endsAt) : Date.parse(item.date) + unknownOutageWindowMs) > now,
        ),
      },
    }

    response.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    response.end(JSON.stringify(body))
    return true
  }

  return { start, stop, serve }
}
