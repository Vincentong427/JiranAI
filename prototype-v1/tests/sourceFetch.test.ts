import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchOfficialPage, SourceRequestError } from '../server/sourceFetch.ts'

const url = 'https://example.com/official-notices'

test('a temporary gateway error gets one retry', async (t) => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    calls++
    return calls === 1 ? new Response('', { status: 502 }) : new Response('official listing')
  })
  assert.equal(await fetchOfficialPage(url, new AbortController().signal), 'official listing')
  assert.equal(calls, 2)
})

test('a permanent HTTP failure is reported without retrying', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 403 }))
  await assert.rejects(fetchOfficialPage(url, new AbortController().signal), {
    name: 'SourceRequestError',
    failure: 'http',
    message: 'HTTP 403',
  })
  assert.equal(fetch.mock.callCount(), 1)
})

test('TLS errors expose a diagnostic code and stop after one attempt', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    const cause = Object.assign(new Error('certificate did not match the host'), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' })
    throw new TypeError('fetch failed', { cause })
  })
  await assert.rejects(fetchOfficialPage(url, new AbortController().signal), (error) =>
    error instanceof SourceRequestError && error.failure === 'network' && error.message.includes('ERR_TLS_CERT_ALTNAME_INVALID'),
  )
  assert.equal(fetch.mock.callCount(), 1)
})

test('honours a publisher asking the client to wait', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    new Response('', { status: 503, headers: { 'Retry-After': '60' } }),
  )
  await assert.rejects(fetchOfficialPage(url, new AbortController().signal), { failure: 'http' })
  assert.equal(fetch.mock.callCount(), 1)
})
