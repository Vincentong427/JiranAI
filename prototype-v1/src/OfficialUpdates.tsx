import { useEffect, useState } from 'react'
import { officialSources, officialUpdatesPath, sourceCheckMinutes } from '../shared/officialUpdates'
import type { OfficialUpdate, OfficialUpdates as Updates, SourceSnapshot } from '../shared/officialUpdates'

const localDate = new Intl.DateTimeFormat('en-MY', {
  timeZone: 'Asia/Kuala_Lumpur',
  dateStyle: 'medium',
})
const localDateTime = new Intl.DateTimeFormat('en-MY', {
  timeZone: 'Asia/Kuala_Lumpur',
  dateStyle: 'medium',
  timeStyle: 'short',
})

function UpdateList({ items }: { items: OfficialUpdate[] }) {
  return (
    <ul className="official-list" role="list">
      {items.map((item) => (
        <li key={item.id} className="official-item">
          <p className="official-meta">
            {item.kind === 'power' ? 'Scheduled outage' : item.kind === 'council-notice' ? 'Council notice' : 'Council news'}
            {' · '}
            <time dateTime={item.date}>
              {item.kind === 'power' ? localDateTime.format(new Date(item.date)) : localDate.format(new Date(item.date))}
            </time>
            {item.kind === 'power' && ' MYT'}
          </p>
          <a href={item.url}>{item.title}</a>
          {item.kind === 'power' && (
            <p className="official-meta">
              {item.area}
              {item.area && item.duration && ' · '}
              {item.duration}
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}

function SourceFeed({ id, result, unavailable }: { id: keyof Updates; result?: SourceSnapshot; unavailable: boolean }) {
  const source = officialSources[id]
  const items = result?.items ?? []
  const showing = 5

  return (
    <section className="official-source" aria-labelledby={id + '-source-heading'}>
      <h3 id={id + '-source-heading'}>{source.name}</h3>
      <p className="official-meta">
        {result?.status === 'failed' && 'Latest check failed. '}
        {result?.lastSuccess ? (
          <>Last synced <time dateTime={result.lastSuccess}>{localDateTime.format(new Date(result.lastSuccess))}</time> MYT.</>
        ) : (
          result?.status === 'failed' || unavailable ? 'No saved updates.' : 'Checking the official source…'
        )}
      </p>

      {items.length > 0 && <UpdateList items={items.slice(0, showing)} />}
      {items.length > showing && (
        <details className="official-more">
          <summary>Show {items.length - showing} more</summary>
          <UpdateList items={items.slice(showing)} />
        </details>
      )}
      {result?.status === 'ready' && items.length === 0 && (
        <p>{id === 'power' ? 'No scheduled outages listed for Muar in the next 14 days.' : 'No council updates listed.'}</p>
      )}

      <a className="official-source-link" href={source.url}>Open {source.name}</a>
    </section>
  )
}

export default function OfficialUpdates() {
  const [updates, setUpdates] = useState<Updates>()
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined

    async function refresh() {
      let nextCheck = 30_000
      try {
        const response = await fetch(officialUpdatesPath, {
          signal: controller.signal,
          cache: 'no-store',
        })
        if (!response.ok) throw new Error('Official updates unavailable')
        const data = await response.json() as Updates
        if (controller.signal.aborted) return
        if (data.power.status === 'checking' || data.council.status === 'checking') nextCheck = 2_000
        setUpdates(data)
        setUnavailable(false)
      } catch {
        if (!controller.signal.aborted) setUnavailable(true)
      }

      if (!controller.signal.aborted) {
        // Read the local snapshot without sending another request to either publisher.
        timer = setTimeout(() => void refresh(), nextCheck)
      }
    }

    void refresh()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [])

  return (
    <section aria-labelledby="official-heading">
      <div className="section-header">
        <div>
          <h2 id="official-heading">Official updates in Muar</h2>
          <p className="official-meta">Sources checked every {sourceCheckMinutes} minutes.</p>
        </div>
      </div>
      {unavailable && <p role="status">The update service is unavailable. Use the official links below.</p>}
      <div className="official-grid">
        <SourceFeed id="power" result={updates?.power} unavailable={unavailable} />
        <SourceFeed id="council" result={updates?.council} unavailable={unavailable} />
      </div>
    </section>
  )
}
