import { useId } from 'react'
import { noticeStatus } from './noticeTiming'
import type { NoticeTiming } from './noticeTiming'

export type Announcement = {
  id: string
  title: string
  description: string
  sample?: boolean
  matchLabel?: string
  timing?: NoticeTiming
  source?: { name: string; url: string }
}

type AnnouncementCardProps = {
  announcement: Announcement
  now: number
  onRemove: () => void
}

export default function AnnouncementCard({ announcement, now, onRemove }: AnnouncementCardProps) {
  const descriptionId = useId()

  return (
    <article className="notice-card">
      {announcement.sample && <span className="sample-label">Fictional sample</span>}
      {announcement.timing && (
        <span className="notice-match">{noticeStatus(announcement.timing, announcement.title, now)}</span>
      )}
      <h3>{announcement.title}</h3>
      <p id={descriptionId}>{announcement.description}</p>
      {announcement.matchLabel && <span className="official-meta">{announcement.matchLabel}</span>}
      {announcement.source && <a href={announcement.source.url}>Original notice from {announcement.source.name}</a>}
      <button
        className="remove-button"
        type="button"
        aria-label={'Remove ' + announcement.title}
        aria-describedby={descriptionId}
        onClick={onRemove}
      >
        Remove
      </button>
    </article>
  )
}
