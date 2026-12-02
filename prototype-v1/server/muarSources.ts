import { load } from 'cheerio'
import { officialSources } from '../shared/officialUpdates.ts'
import type { OfficialUpdate } from '../shared/officialUpdates.ts'

const dayMs = 24 * 60 * 60 * 1000
const powerSearchUrl = 'https://www.tnb.com.my/third-party/power-alert.php'
const malaysiaDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kuala_Lumpur',
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
})

const malayMonths = ['jan', 'feb', 'mac', 'apr', 'mei', 'jun', 'jul', 'ogs', 'sep', 'okt', 'nov', 'dis']

function clean(text: string) {
  return text.normalize('NFKC').replace(/\s+/g, ' ').trim()
}

function officialLink(href: string | undefined, base: string, host: RegExp) {
  if (!href) return null

  try {
    const url = new URL(href, base)
    return url.protocol === 'https:' && host.test(url.hostname) && !url.username && !url.password
      ? url.href
      : null
  } catch {
    return null
  }
}

function calendarDate(year: string, month: string, day: string) {
  const date = [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-')
  const timestamp = Date.parse(date)
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().startsWith(date) ? date : null
}

export function muarPowerSearch(now: number) {
  const url = new URL(powerSearchUrl)
  // The public Power Alert form uses state 12 for Johor and area 5 for Muar.
  url.search = new URLSearchParams({
    state: '12',
    secondChoice: '5',
    DateFrom: malaysiaDate.format(now - dayMs),
    DateTo: malaysiaDate.format(now + 14 * dayMs),
  }).toString()
  return url
}

export function readPowerNotices(html: string): OfficialUpdate[] {
  const $ = load(html)
  const grid = $('#grid')
  if (!grid.find('thead th[data-field="TarikhNotis"]').length) {
    throw new Error('Power Alert results table was missing.')
  }

  const rows = grid.find('tbody tr')
  if (rows.length === 1 && rows.first().hasClass('k-no-data')) return []

  const notices = new Map<string, OfficialUpdate>()
  for (const row of rows) {
    const cells = $(row).children('td')
    const subArea = clean(cells.eq(1).text())
    const dateText = clean(cells.eq(2).text())
    const duration = clean(cells.eq(3).text())
    const title = clean(cells.eq(4).text())
    const area = clean(cells.eq(5).text())
    const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}):([0-5]\d) (AM|PM)$/i.exec(dateText)
    if (!match || !title || subArea.toLowerCase() !== 'muar') continue

    const [, day, month, year, hour, minute, meridiem] = match
    const dayOfNotice = calendarDate(year, month, day)
    if (!dayOfNotice || Number(hour) < 1 || Number(hour) > 12) continue

    const hour24 = Number(hour) % 12 + (meridiem.toUpperCase() === 'PM' ? 12 : 0)
    const startsAt = Date.parse(dayOfNotice + 'T' + String(hour24).padStart(2, '0') + ':' + minute + ':00+08:00')
    const hours = /^(\d+(?:\.\d+)?)\s*hr\(s\)$/i.exec(duration)
    const durationMs = hours ? Number(hours[1]) * 60 * 60 * 1000 : null
    const attachments = cells.eq(6).find('a')
    const href = attachments.filter((_, link) => clean($(link).text()) === 'English').first().attr('href')
      ?? attachments.first().attr('href')
    const url = officialLink(href, officialSources.power.url, /^snm\.tnb\.com\.my$/)
      ?? officialSources.power.url
    const id = ['power', startsAt, title, area].join('|')

    notices.set(id, {
      id,
      kind: 'power',
      title,
      url,
      date: new Date(startsAt).toISOString(),
      endsAt: durationMs === null ? null : new Date(startsAt + durationMs).toISOString(),
      duration,
      area,
    })
  }

  if (notices.size === 0) throw new Error('Power Alert returned unrecognised Muar rows.')
  return [...notices.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function readCouncilNotices(html: string): OfficialUpdate[] {
  const $ = load(html)
  const sections = [
    ['#nav-berita', 'council-news'],
    ['#nav-pengumuman', 'council-notice'],
  ] as const
  const notices = new Map<string, OfficialUpdate>()
  let emptySections = 0

  for (const [section, kind] of sections) {
    const table = $(section).find('table tbody')
    if (!table.length) throw new Error('The Muar council listing table was missing.')

    const rows = table.find('tr')
    if (rows.length === 1 && clean(rows.first().text()).toLowerCase() === 'tiada informasi') {
      emptySections++
      continue
    }

    for (const row of rows) {
      const cells = $(row).children('td')
      const link = cells.eq(1).find('a').first()
      const url = officialLink(link.attr('href'), officialSources.council.url, /^(www\.)?mpmuar\.gov\.my$/)
      const title = clean(link.text())
      const match = /^(\d{1,2}) (\p{L}+) (\d{4})$/u.exec(clean(cells.eq(0).text()))
      if (!url || !title || !match) continue

      const [, day, monthName, year] = match
      const month = malayMonths.indexOf(monthName.toLowerCase()) + 1
      const date = month && calendarDate(year, String(month), day)
      if (!date) continue

      // The portal can list the same article under Berita and Pengumuman.
      notices.set(url, { id: url, kind, title, url, date })
    }
  }

  if (notices.size === 0 && emptySections !== sections.length) {
    throw new Error('The Muar council listing contained no recognisable notices.')
  }
  return [...notices.values()].sort((a, b) => b.date.localeCompare(a.date))
}
