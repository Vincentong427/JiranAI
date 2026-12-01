export type Announcement = {
  id: string
  title: string
  description: string
  sample?: boolean
}

type AnnouncementCardProps = {
  announcement: Announcement
  onRemove: () => void
}

export default function AnnouncementCard({ announcement, onRemove }: AnnouncementCardProps) {
  const descriptionId = 'notice-description-' + announcement.id

  return (
    <article className="notice-card">
      {announcement.sample && <span className="sample-label">Fictional sample</span>}
      <h3>{announcement.title}</h3>
      <p id={descriptionId}>{announcement.description}</p>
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
