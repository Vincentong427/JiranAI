import assert from 'node:assert/strict'
import test from 'node:test'
import type { OfficialUpdate } from '../shared/officialUpdates.ts'
import { matchHomeArea, validateHomeArea } from '../src/homeArea.ts'
import { noticeStatus } from '../src/noticeTiming.ts'

const power: OfficialUpdate = {
  id: 'power',
  kind: 'power',
  title: 'Scheduled outage',
  url: 'https://example.com/outage',
  date: '2026-12-02T02:00:00.000Z',
  endsAt: '2026-12-02T04:00:00.000Z',
  area: 'JLN KEBUN BARU, 84200',
  duration: '2 hr(s)',
}

test('matches a named street from a home area containing both the street and neighbourhood', () => {
  const home = { district: 'Daerah Muar, Johor', locality: 'Jalan Kebun Baru, Bukit Kepong', postcode: '' }
  assert.equal(validateHomeArea(home), '')
  assert.equal(matchHomeArea(power, home), 'named-area')
  assert.equal(matchHomeArea(power, { ...home, district: 'Kluang' }), null)
  assert.equal(matchHomeArea({ ...power, area: 'Jalan Kebun Baruan' }, home), null)
})

test('a postcode match on a different street is marked as uncertain', () => {
  const home = { district: 'Muar', locality: 'Jalan Kenanga', postcode: '84200' }
  assert.equal(matchHomeArea(power, home), 'postcode')
  assert.equal(matchHomeArea(power, { ...home, postcode: '' }), null)
  assert.equal(matchHomeArea(power, { ...home, locality: 'Jalan, Muar' }), 'postcode')
  assert.notEqual(validateHomeArea({ ...home, locality: 'Jalan, Muar' }), '')
  assert.equal(matchHomeArea(
    { ...power, kind: 'council-notice', title: 'Reference no. 84200' },
    home,
  ), null)
})

test('nationwide and district notices are identified from their coverage', () => {
  const home = { district: 'Muar', locality: 'Taman Bakri', postcode: '84200' }
  assert.equal(matchHomeArea({ ...power, kind: 'national' }, null), 'nationwide')
  const council = { ...power, kind: 'council-notice' as const, title: 'Rancangan Tempatan Daerah Muar 2030' }
  assert.equal(matchHomeArea(council, home), 'district')
  assert.equal(matchHomeArea(council, { ...home, district: 'Kluang' }), null)
})

test('saved notices distinguish past outage windows, unknown end times and test notices', () => {
  const during = Date.parse('2026-12-02T03:00:00.000Z')
  assert.equal(noticeStatus(power, power.title, Date.parse('2026-12-02T01:59:00.000Z')), 'Upcoming outage')
  assert.equal(noticeStatus(power, power.title, during), 'In scheduled outage window')
  assert.equal(noticeStatus(power, power.title, Date.parse('2026-12-02T04:00:00.000Z')), 'Past outage')
  assert.equal(noticeStatus({ ...power, endsAt: null }, power.title, during), 'End time unconfirmed')
  assert.equal(noticeStatus({ ...power, kind: 'national' }, 'UJIAN SIMULASI MySiren', during), 'Test notice')
})
