import { useEffect, useState } from 'react'
import { officialSources, officialUpdatesPath, sourceCheckMinutes } from '../shared/officialUpdates'
import type { OfficialUpdate, OfficialUpdates as Updates, SourceSnapshot } from '../shared/officialUpdates'
import type { Announcement } from './AnnouncementCard'
import { isMuarDistrict, matchHomeArea } from './homeArea'
import type { HomeArea, HomeAreaMatch } from './homeArea'
import { noticeStatus } from './noticeTiming'
import type { NoticeTiming } from './noticeTiming'

const localDate = new Intl.DateTimeFormat('en-MY', {
  timeZone: 'Asia/Kuala_Lumpur',
  dateStyle: 'medium',
})
const localDateTime = new Intl.DateTimeFormat('en-MY', {
  timeZone: 'Asia/Kuala_Lumpur',
  dateStyle: 'medium',
  timeStyle: 'short',
})

const matchLabels: Record<HomeAreaMatch, string> = {
  'named-area': 'Your area is named',
  district: 'Applies across Muar',
  postcode: 'Postcode only',
  nationwide: 'Applies nationwide',
}

const failureLabels = {
  timeout: 'The publisher did not respond in time.',
  network: 'Could not connect to the publisher.',
  http: 'The publisher returned an error.',
  format: 'Could not read the publisher’s listing.',
}

type MatchedUpdate = { item: OfficialUpdate; match: HomeAreaMatch }
type SaveOptions = {
  now: number
  savedIds: ReadonlySet<string>
  onAdd: (announcement: Announcement) => void
}

function UpdateList({ items, sourceName, now, savedIds, onAdd }: SaveOptions & {
  items: MatchedUpdate[]
  sourceName: string
}) {
  return (
    <ul className="official-list" role="list">
      {items.map(({ item, match }) => {
        const isPower = item.kind === 'power'
        const timing: NoticeTiming = { kind: item.kind, date: item.date, ...(isPower ? { endsAt: item.endsAt } : {}) }
        const date = new Date(item.date)
        const dateLabel = isPower ? localDateTime.format(date) + ' MYT' : 'Posted ' + localDate.format(date)
        const added = savedIds.has(item.id)
        const buttonLabel = added ? 'Added to Community announcements' : 'Add to Community announcements'

        return (
          <li key={item.id} className="official-item">
            <p className="official-meta">
              {noticeStatus(timing, item.title, now)} · <time dateTime={item.date}>{dateLabel}</time>
            </p>
            <a href={item.url}>{item.title}</a>
            <p className="notice-match">{matchLabels[match]}</p>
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
                  timing,
                  matchLabel: matchLabels[match],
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

function SourceFeed({ id, result, home, now, savedIds, onAdd }: SaveOptions & {
  id: keyof Updates
  result: SourceSnapshot
  home: HomeArea | null
}) {
  const source = officialSources[id]
  const items: MatchedUpdate[] = []
  const nearby: MatchedUpdate[] = []
  for (const item of result.items) {
    const match = matchHomeArea(item, home)
    if (match === 'postcode') nearby.push({ item, match })
    else if (match) items.push({ item, match })
  }
  const showing = 5
  const listOptions = { sourceName: source.name, savedIds, onAdd, now }
  const failed = result.status === 'failed'

  return (
    <section className="official-source" aria-labelledby={id + '-source-heading'}>
      <h3 id={id + '-source-heading'}>{source.name}</h3>
      {failed && (
        <p className="official-meta source-error">
          {result.failure ? failureLabels[result.failure] : 'The latest check failed.'}
          {' '}{result.items.length ? 'Showing saved results.' : 'No saved notices.'}
        </p>
      )}
      <p className="official-meta">
        {result.lastSuccess ? (
          <>Last synced <time dateTime={result.lastSuccess}>{localDateTime.format(new Date(result.lastSuccess))}</time> MYT.</>
        ) : (
          failed ? 'Waiting for the next scheduled check.' : 'Checking the official source…'
        )}
      </p>

      {items.length > 0 && <UpdateList items={items.slice(0, showing)} {...listOptions} />}
      {items.length > showing && (
        <details className="official-more">
          <summary>Show {items.length - showing} more</summary>
          <UpdateList items={items.slice(showing)} {...listOptions} />
        </details>
      )}
      {result.status === 'ready' && items.length === 0 && (
        <p>
          {id === 'national' ? 'No nationwide notices in the latest posts.'
            : !home ? 'Save your home area to see matching notices.'
            : isMuarDistrict(home.district) ? 'No recent notices name your home area.'
            : 'This source covers Muar district.'}
        </p>
      )}
      {nearby.length > 0 && (
        <details className="official-more nearby-notices">
          <summary>Possibly nearby ({nearby.length})</summary>
          <p className="official-meta">These notices match your postcode. Check the original notice for affected streets.</p>
          <UpdateList items={nearby} {...listOptions} />
        </details>
      )}

      <a className="official-source-link" href={source.url}>Open {source.name}</a>
    </section>
  )
}

export default function OfficialUpdates({ home, now, savedIds, onAdd }: SaveOptions & {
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

  const visibleSources = updates && (['national', 'power', 'council'] as const).filter((id) =>
    updates[id]?.status !== 'disabled',
  )

  return (
    <section aria-labelledby="official-heading">
      <div className="section-header">
        <div>
          <h2 id="official-heading">Official updates</h2>
          <p className="official-meta">Sources checked every {sourceCheckMinutes} minutes.</p>
        </div>
      </div>
      {unavailable && <p role="status">{updates ? 'The update service is unavailable. Showing the last loaded results.' : 'The update service is unavailable.'}</p>}
      {!updates && !unavailable && <p role="status">Checking official sources…</p>}
      {updates && !visibleSources?.length && <p>No official sources are enabled.</p>}
      <div className="official-grid">
        {updates && visibleSources?.map((id) => updates[id] && (
          <SourceFeed
            key={id}
            id={id}
            result={updates[id]}
            home={home}
            now={now}
            savedIds={savedIds}
            onAdd={onAdd}
          />
        ))}
      </div>
    </section>
  )
}
