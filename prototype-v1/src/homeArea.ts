import type { OfficialUpdate } from '../shared/officialUpdates'

export type HomeArea = { district: string; locality: string; postcode: string }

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

function containsPlace(text: string, place: string) {
  return (' ' + normalise(text) + ' ').includes(' ' + normalise(place) + ' ')
}

export function isMuarDistrict(district: string) {
  return /^(?:daerah )?muar(?: district)?(?: johor)?(?: malaysia)?$/.test(normalise(district))
}

export function validateHomeArea(area: HomeArea) {
  if (!/\p{L}/u.test(area.district)) return 'Enter your city or district.'
  if (!/\p{L}/u.test(area.locality) || /^(?:muar|johor|jalan|taman|kampung|bukit)$/.test(normalise(area.locality))) {
    return 'Enter a street or neighbourhood, such as Bukit Bakri.'
  }
  if (area.postcode && !/^\d{5}$/.test(area.postcode)) return 'Use a five-digit postcode.'
  return ''
}

export function matchesHomeArea(update: OfficialUpdate, area: HomeArea | null) {
  if (update.kind === 'national') return true
  if (!area || !isMuarDistrict(area.district)) return false

  if (update.kind === 'power') {
    // The listed affected areas are more reliable than a notice title or substation name.
    return containsPlace(update.area, area.locality)
      || Boolean(area.postcode && containsPlace(update.area, area.postcode))
  }

  const title = normalise(update.title)
  const districtWide = update.kind === 'council-notice'
    && /\b(?:seluruh (?:daerah )?muar|across muar district|rancangan tempatan daerah muar)\b/.test(title)
  return districtWide || containsPlace(update.title, area.locality)
    || Boolean(area.postcode && /\b(?:poskod|postcode)\b/i.test(update.title)
      && containsPlace(update.title, area.postcode))
}
