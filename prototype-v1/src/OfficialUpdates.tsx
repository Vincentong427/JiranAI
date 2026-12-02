import { useEffect, useState } from 'react'
import { officialSources, officialUpdatesPath, sourceCheckMinutes } from '../shared/officialUpdates'
import type { OfficialUpdate, OfficialUpdates as Updates, SourceSnapshot } from '../shared/officialUpdates'
import type { Announcement } from './AnnouncementCard'
import { isMuarDistrict, matchesHomeArea } from './homeArea'
import type { HomeArea } from './homeArea'

const localDate = new Intl.DateTimeFormat('en-MY', {
  timeZone: 'Asia/Kuala_Lumpur',
  dateStyle: 'medium',
})
const localDateTime = new Intl.DateTimeFormat('en-MY', {
  timeZone: 'Asia/Kuala_Lumpur',
  dateStyle: 'medium',
  timeStyle: 'short',
})

const kindLabels = {
  power: 'Scheduled outage',
  'council-notice': 'Council notice',
  'council-news': 'Council news',
  national: 'Nationwide update',
}

type SaveOptions = {
  savedIds: ReadonlySet<string>
  onAdd: (announcement: Announcement) => void
}

function UpdateList({ items, sourceName, savedIds, onAdd }: SaveOptions & {
  items: OfficialUpdate[]
  sourceName: string
}) {
  return (
    <ul className="official-list" role="list">
      {items.map((item) => {
        const isPower = item.kind === 'power'
        const date = new Date(item.date)
        const dateLabel = isPower ? localDateTime.format(date) + ' MYT' : 'Posted ' + localDate.format(date)
        const added = savedIds.has(item.id)
        const buttonLabel = added ? 'Added to Community announcements' : 'Add to Community announcements'

        return (
          <li key={item.id} className="official-item">
            <p className="official-meta">
              {kindLabels[item.kind]} · <time dateTime={item.date}>{dateLabel}</time>
            </p>
            <a href={item.url}>{item.title}</a>
            {isPower && <p className="official-meta">{[item.area, item.duration].filter(Boolean).join(' · ')}</p>}
            <button
              type="button"
              className="remove-button save-update"
              aria-label={buttonLabel + ': ' + item.title}
              aria-disabled={added}
              onClick={() => {
                if (!added) onAdd({
                  id: item.id,
                  title: item.title,
                  description: isPower ? [dateLabel, item.area, item.duration].filter(Boolean).join(' · ') : dateLabel,
                  source: { name: sourceName, url: item.url },
                })
              }}
            >
              {buttonLabel}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function SourceFeed({ id, result, unavailable, home, savedIds, onAdd }: SaveOptions & {
  id: keyof Updates
  result?: SourceSnapshot
  unavailable: boolean
  home: HomeArea | null
}) {
  const source = officialSources[id]
  const items = result?.items.filter((item) => matchesHomeArea(item, home)) ?? []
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

      {items.length > 0 && (
        <UpdateList items={items.slice(0, showing)} sourceName={source.name} savedIds={savedIds} onAdd={onAdd} />
      )}
      {items.length > showing && (
        <details className="official-more">
          <summary>Show {items.length - showing} more</summary>
          <UpdateList items={items.slice(showing)} sourceName={source.name} savedIds={savedIds} onAdd={onAdd} />
        </details>
      )}
      {result?.status === 'ready' && items.length === 0 && (
        <p>
          {id === 'national' ? 'No nationwide notices in the latest posts.'
            : !home ? 'Save your home area to see matching notices.'
            : isMuarDistrict(home.district) ? 'No recent notices match your home area.'
            : 'This source covers Muar district.'}
        </p>
      )}

      <a className="official-source-link" href={source.url}>Open {source.name}</a>
    </section>
  )
}

export default function OfficialUpdates({ home, savedIds, onAdd }: SaveOptions & {
  home: HomeArea | null
}) {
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
        if (Object.values(data).some((source) => source.status === 'checking')) nextCheck = 2_000
        setUpdates(data)
        setUnavailable(false)
      } catch {
        if (!controller.signal.aborted) setUnavailable(true)
      }

      if (!controller.signal.aborted) {
        // Read the local snapshot without sending another request to the publishers.
        timer = setTimeout(() => void refresh(), nextCheck)
      }
    }

    void refresh()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [])

  const visibleSources = (['national', 'power', 'council'] as const).filter((id) =>
    updates?.[id] && updates[id].status !== 'disabled',
  )

  return (
    <section aria-labelledby="official-heading">
      <div className="section-header">
        <div>
          <h2 id="official-heading">Official updates</h2>
          <p className="official-meta">Sources checked every {sourceCheckMinutes} minutes.</p>
        </div>
      </div>
      {unavailable && <p role="status">The update service is unavailable.</p>}
      {!updates && !unavailable && <p role="status">Checking official sources…</p>}
      {updates && !visibleSources.length && <p>No official sources are enabled.</p>}
      <div className="official-grid">
        {visibleSources.map((id) => (
          <SourceFeed
            key={id}
            id={id}
            result={updates?.[id]}
            unavailable={unavailable}
            home={home}
            savedIds={savedIds}
            onAdd={onAdd}
          />
        ))}
      </div>
    </section>
  )
}
