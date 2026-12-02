import type { OfficialUpdate } from '../shared/officialUpdates'

export type NoticeTiming = {
  kind: OfficialUpdate['kind']
  date: string
  endsAt?: string | null
}

const kindLabels = {
  power: 'Scheduled outage',
  'council-notice': 'Council notice',
  'council-news': 'Council news',
  national: 'Nationwide update',
}

export function noticeStatus(timing: NoticeTiming, title: string, now: number) {
  if (timing.kind === 'national' && /\b(?:ujian|test|testing|simulasi|simulation|drill|latih amal|exercise)\b/i.test(title)) {
    return 'Test notice'
  }
  if (timing.kind !== 'power') return kindLabels[timing.kind]

  const start = Date.parse(timing.date)
  if (!Number.isFinite(start)) return kindLabels.power
  if (now < start) return 'Upcoming outage'
  const end = Date.parse(timing.endsAt ?? '')
  if (!Number.isFinite(end)) return 'End time unconfirmed'
  return now >= end ? 'Past outage' : 'In scheduled outage window'
}
