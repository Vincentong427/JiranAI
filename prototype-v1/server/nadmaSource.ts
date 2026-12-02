import { load } from 'cheerio'
import { officialSources } from '../shared/officialUpdates.ts'
import type { OfficialUpdate } from '../shared/officialUpdates.ts'

const nationwide = /\b(?:seluruh negara|seluruh malaysia|nationwide|across malaysia|countrywide)\b/i
const publicNotice = /\b(?:mysiren|amaran|warning|advisory|makluman|pemberitahuan|notis|notice|ujian|test|simulasi|drill)\b/i

export function readNationalNotices(html: string): OfficialUpdate[] {
  const $ = load(html)
  const articles = $('article[itemtype$="/BlogPosting"]')
  const notices = new Map<string, OfficialUpdate>()
  let readableArticles = 0

  for (const article of articles) {
    const entry = $(article)
    const heading = entry.find('h2[itemprop="name"] a').first()
    const title = heading.text().normalize('NFKC').replace(/\s+/g, ' ').trim()
    const href = heading.attr('href')
    const published = Date.parse(entry.find('time[itemprop="datePublished"]').first().attr('datetime') ?? '')
    if (!title || !href || !Number.isFinite(published)) continue
    readableArticles++
    if (!nationwide.test(title) || !publicNotice.test(title)) continue

    const url = new URL(href, officialSources.national.url)
    if (url.origin !== new URL(officialSources.national.url).origin || url.username || url.password) continue

    notices.set(url.href, {
      id: url.href,
      title,
      url: url.href,
      date: new Date(published).toISOString(),
      kind: 'national',
    })
  }

  if (!readableArticles) throw new Error('The NADMA media listing contained no recognisable articles.')
  return [...notices.values()].sort((a, b) => b.date.localeCompare(a.date))
}
