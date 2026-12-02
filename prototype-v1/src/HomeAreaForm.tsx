import { useState } from 'react'
import type { FormEvent } from 'react'
import { isMuarDistrict, validateHomeArea } from './homeArea'
import type { HomeArea } from './homeArea'

const emptyArea: HomeArea = { district: '', locality: '', postcode: '' }

export default function HomeAreaForm({ home, onChange }: {
  home: HomeArea | null
  onChange: (area: HomeArea | null) => void
}) {
  const [draft, setDraft] = useState(home ?? emptyArea)
  const [error, setError] = useState('')

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const area = {
      district: draft.district.trim(),
      locality: draft.locality.trim(),
      postcode: draft.postcode.trim(),
    }
    const validation = validateHomeArea(area)
    setError(validation)
    if (!validation) onChange(area)
  }

  function update(field: keyof HomeArea, value: string) {
    setDraft((previous) => ({ ...previous, [field]: value }))
    setError('')
  }

  return (
    <section className="form-panel" aria-labelledby="home-area-heading">
      <h2 id="home-area-heading">Home address</h2>
      <p className="official-meta" id="home-area-help">
        Enter your street or neighbourhood, or both separated by a comma. Leave out your house number. Your settings stay in this browser.
      </p>
      <form onSubmit={save} aria-describedby="home-area-help" autoComplete="off" noValidate>
        <div className="address-fields">
          <label>
            Street or neighbourhood
            <input
              name="locality"
              value={draft.locality}
              onChange={(event) => update('locality', event.target.value)}
              placeholder="e.g. Bukit Bakri"
              maxLength={100}
              required
            />
          </label>
          <label>
            City or district
            <input
              name="district"
              value={draft.district}
              onChange={(event) => update('district', event.target.value)}
              placeholder="e.g. Muar"
              maxLength={60}
              required
            />
          </label>
          <label>
            Postcode (optional)
            <input
              name="postcode"
              value={draft.postcode}
              onChange={(event) => update('postcode', event.target.value)}
              inputMode="numeric"
              maxLength={5}
            />
          </label>
        </div>
        <p className="form-error" role="alert">{error}</p>
        <div className="address-actions">
          <button className="add-button" type="submit">Save home area</button>
          {home && (
            <button className="remove-button" type="button" onClick={() => {
              setDraft(emptyArea)
              setError('')
              onChange(null)
            }}>Clear home area</button>
          )}
        </div>
      </form>
      <p className="official-meta home-status" role="status">
        {home
          ? 'Showing updates for ' + home.locality + ', ' + home.district + '.'
            + (isMuarDistrict(home.district) ? '' : ' Local sources currently cover Muar district.')
          : 'Save your home area to see matching local updates.'}
      </p>
    </section>
  )
}
