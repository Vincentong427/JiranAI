import { useId } from 'react'

export type Announcement = {
  id: string
  title: string
  description: string
  sample?: boolean
  source?: { name: string; url: string }
}

type AnnouncementCardProps = {
  announcement: Announcement
  onRemove: () => void
}

export default function AnnouncementCard({ announcement, onRemove }: AnnouncementCardProps) {
  const descriptionId = useId()

  return (
    <article className="notice-card">
      {announcement.sample && <span className="sample-label">Fictional sample</span>}
      <h3>{announcement.title}</h3>
      <p id={descriptionId}>{announcement.description}</p>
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
