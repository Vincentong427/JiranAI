import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import AnnouncementCard from './AnnouncementCard'
import type { Announcement } from './AnnouncementCard'
import OfficialUpdates from './OfficialUpdates'
import HomeAreaForm from './HomeAreaForm'
import type { HomeArea } from './homeArea'
import { useBrowserStorage } from './browserStorage'

const initialAnnouncements: Announcement[] = [
  {
    id: 'sample-water',
    sample: true,
    title: 'Water disruption',
    description: 'Block A will have a water supply interruption from 9 AM to 5 PM.',
  },
  {
    id: 'sample-lift',
    sample: true,
    title: 'Lift maintenance',
    description: 'The Block B lift will be out of service from 10 AM to 12 PM.',
  },
]

const maxNoticeLength = 500

function App() {
  const [announcements, setAnnouncements] = useState<Announcement[]>(initialAnnouncements)
  const [home, setHome] = useBrowserStorage<HomeArea | null>('jiranai.home-area.v1', null)
  const [saved, setSaved] = useBrowserStorage<Announcement[]>('jiranai.saved-official.v1', [])
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const noticeInput = useRef<HTMLTextAreaElement>(null)
  const boardHeading = useRef<HTMLHeadingElement>(null)
  const board = [...saved, ...announcements]
  const savedIds = new Set(saved.map((announcement) => announcement.id))
  const count = board.length
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])

  function addAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const description = notice.trim()

    if (!description || description.length > maxNoticeLength) {
      setError(
        description
          ? 'Use 500 characters or fewer.'
          : 'Enter a community notice.',
      )
      noticeInput.current?.focus()
      return
    }

    const announcement: Announcement = {
      id: crypto.randomUUID(),
      title: 'New announcement',
      description,
    }

    setAnnouncements((previous) => [...previous, announcement])
    setNotice('')
    setError('')
    noticeInput.current?.focus()
  }

  function saveOfficialAnnouncement(announcement: Announcement) {
    setSaved((previous) => previous.some((item) => item.id === announcement.id)
      ? previous
      : [announcement, ...previous])
  }

  function removeAnnouncement(id: string) {
    if (savedIds.has(id)) {
      setSaved((previous) => previous.filter((announcement) => announcement.id !== id))
    } else {
      setAnnouncements((previous) => previous.filter((announcement) => announcement.id !== id))
    }
    boardHeading.current?.focus()
  }

  return (
    <>
      <header className="site-header">
        <div className="page-width">
          <h1>JiranAI</h1>
          <p>Community announcement dashboard</p>
        </div>
      </header>

      <main className="page-width dashboard">
        <HomeAreaForm home={home} onChange={setHome} />
        <OfficialUpdates home={home} now={now} savedIds={savedIds} onAdd={saveOfficialAnnouncement} />
        <section aria-labelledby="announcements-heading">
          <div className="section-header">
            <h2 id="announcements-heading" ref={boardHeading} tabIndex={-1}>
              Community announcements
            </h2>
            <p className="notice-count" role="status">
              {count} {count === 1 ? 'notice' : 'notices'}
            </p>
          </div>

          {count === 0 ? (
            <p className="empty-state">No announcements yet. Add a notice below.</p>
          ) : (
            <ul className="notice-list" role="list">
              {board.map((announcement) => (
                <li key={announcement.id}>
                  <AnnouncementCard
                    announcement={announcement}
                    now={now}
                    onRemove={() => removeAnnouncement(announcement.id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="form-panel" aria-labelledby="add-heading">
          <h2 id="add-heading">Add an announcement</h2>
          <form onSubmit={addAnnouncement} noValidate>
            <label htmlFor="notice">Community notice</label>
            <p id="notice-hint" className="form-hint">
              Use up to {maxNoticeLength} characters.
            </p>
            <textarea
              id="notice"
              name="notice"
              ref={noticeInput}
              rows={4}
              required
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'notice-hint notice-error' : 'notice-hint'}
              value={notice}
              onChange={(event) => {
                setNotice(event.target.value)
                setError('')
              }}
            />
            <p id="notice-error" className="form-error" role="alert">{error}</p>
            <button className="add-button" type="submit">Add announcement</button>
          </form>
        </section>
      </main>
    </>
  )
}

export default App
