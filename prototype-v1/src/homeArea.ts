import type { OfficialUpdate } from '../shared/officialUpdates'

export type HomeArea = { district: string; locality: string; postcode: string }

export type HomeAreaMatch = 'named-area' | 'district' | 'postcode' | 'nationwide'

const abbreviations = new Map([
  ['bkt', 'bukit'],
  ['jln', 'jalan'],
  ['kg', 'kampung'],
  ['kpg', 'kampung'],
  ['tmn', 'taman'],
])

function normalise(value: string) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .split(' ').map((word) => abbreviations.get(word) ?? word).join(' ')
}

function placeNames(locality: string) {
  return locality.split(/[,;\n]+/).map(normalise).filter((part) =>
    /\p{L}/u.test(part)
    && !/^(?:muar|daerah muar|muar district|johor|malaysia|jalan|taman|kampung|bukit)$/.test(part),
  )
}

export function isMuarDistrict(district: string) {
  return /^(?:daerah )?muar(?: district)?(?: johor)?(?: malaysia)?$/.test(normalise(district))
}

export function validateHomeArea(area: HomeArea) {
  if (!/\p{L}/u.test(area.district)) return 'Enter your city or district.'
  if (!placeNames(area.locality).length) return 'Enter a street or neighbourhood, such as Bukit Bakri.'
  if (area.postcode && !/^\d{5}$/.test(area.postcode)) return 'Use a five-digit postcode.'
  return ''
}

export function matchHomeArea(update: OfficialUpdate, area: HomeArea | null): HomeAreaMatch | null {
  if (update.kind === 'national') return 'nationwide'
  if (!area || !isMuarDistrict(area.district)) return null

  const power = update.kind === 'power'
  // Power Alert provides a separate affected-area field. A council listing provides only the heading.
  const text = normalise(power ? update.area : update.title)
  if (update.kind === 'council-notice'
    && /\b(?:seluruh (?:daerah )?muar|across muar district|rancangan tempatan daerah muar)\b/.test(text)) {
    return 'district'
  }

  const searchable = ' ' + text + ' '
  if (placeNames(area.locality).some((place) => searchable.includes(' ' + place + ' '))) return 'named-area'
  if (/^\d{5}$/.test(area.postcode) && (power || /\b(?:poskod|postcode)\b/.test(text))
    && searchable.includes(' ' + area.postcode + ' ')) return 'postcode'

  return null
}
