import { setTimeout as delay } from 'node:timers/promises'
import type { SourceSnapshot } from '../shared/officialUpdates.ts'

type RequestFailure = Exclude<NonNullable<SourceSnapshot['failure']>, 'format'>
const temporaryStatuses = new Set([408, 500, 502, 503, 504])
const temporaryCodes = new Set([
  'EAI_AGAIN', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_SOCKET',
])

export class SourceRequestError extends Error {
  readonly failure: RequestFailure
  readonly retryable: boolean

  constructor(message: string, failure: RequestFailure, retryable: boolean) {
    super(message)
    this.name = 'SourceRequestError'
    this.failure = failure
    this.retryable = retryable
  }
}

function errorCode(error: unknown) {
  return error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' ? error.code : ''
}

async function requestPage(url: string | URL, signal: AbortSignal) {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
      headers: { Accept: 'text/html' },
    })
    if (!response.ok) {
      await response.body?.cancel().catch(() => {})
      throw new SourceRequestError(
        'HTTP ' + response.status,
        'http',
        temporaryStatuses.has(response.status) && !response.headers.has('retry-after'),
      )
    }
    return await response.text()
  } catch (error) {
    if (error instanceof SourceRequestError || signal.aborted) throw error
    const cause = error instanceof Error ? error.cause : undefined
    const code = errorCode(cause) || errorCode(error)
    const timedOut = (error instanceof Error && error.name === 'TimeoutError')
      || code === 'ETIMEDOUT' || code === 'UND_ERR_CONNECT_TIMEOUT'
    const detail = cause instanceof Error ? cause.message : String(error)
    throw new SourceRequestError(
      code ? code + ': ' + detail : detail,
      timedOut ? 'timeout' : 'network',
      timedOut || temporaryCodes.has(code),
    )
  }
}

export async function fetchOfficialPage(url: string | URL, signal: AbortSignal) {
  try {
    return await requestPage(url, signal)
  } catch (error) {
    if (!(error instanceof SourceRequestError) || !error.retryable || signal.aborted) throw error
    await delay(1_000, undefined, { signal })
    return requestPage(url, signal)
  }
}
