import crypto from 'node:crypto'
import type { Interval } from '../contracts/Exchange.js'

type KrakenPrivatePayload = Record<string, string | number | boolean>

export const getIntervalInMin = (interval: Interval): number => {
  switch (interval) {
    case '1m':
      return 1
    case '5m':
      return 5
    case '15m':
      return 15
    case '1h':
      return 60
    case '4h':
      return 240
    case '1d':
      return 1440
  }
}

const origin = 'https://api.kraken.com'
const timeoutMs = 10_000

// Offline fixtures only. The application never supplies a private transport.
interface PrivateFixture {
  apiKey: string
  apiSecret: string
  respond(input: { request: Request }): Promise<Response>
}

// Shared by all fixture clients in this process, including after clock rollback.
let lastNonce = 0

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.redirected || !response.ok) {
    throw new Error(`Kraken HTTP ${response.status}`)
  }
  return response.json() as Promise<T>
}

export class KrakenClient {
  constructor(
    baseUrl: string,
    private readonly fixture?: PrivateFixture,
  ) {
    if (baseUrl !== origin && baseUrl !== `${origin}/`) {
      throw new Error('Kraken origin not allowed')
    }
  }

  async publicRequest<TResponse>(
    path: string,
    params: Record<string, string | number> = {},
    signal?: AbortSignal,
  ): Promise<TResponse> {
    if (path !== '/0/public/OHLC' && path !== '/0/public/AssetPairs') {
      throw new Error('Kraken public path not allowed')
    }
    const url = new URL(path, origin)
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, String(value))
    }
    signal?.throwIfAborted()
    const timeout = AbortSignal.timeout(timeoutMs)
    return parseResponse<TResponse>(
      await fetch(url, {
        redirect: 'error',
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      }),
    )
  }

  async privateRequest<TResponse>(
    path: string,
    payload: KrakenPrivatePayload = {},
  ): Promise<TResponse> {
    if (!this.fixture) throw new Error('Kraken private access disabled')
    if (path !== '/0/private/TradeVolume') throw new Error('Kraken private path not allowed')
    if (Object.hasOwn(payload, 'nonce')) throw new Error('Kraken nonce is reserved')

    const body = new URLSearchParams()
    for (const [key, value] of Object.entries(payload)) body.set(key, String(value))
    lastNonce = Math.max(Date.now(), lastNonce + 1)
    const nonce = String(lastNonce)
    body.set('nonce', nonce)
    const request = new Request(new URL(path, origin), {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'API-Key': this.fixture.apiKey,
        'API-Sign': this.sign(path, nonce, body.toString(), this.fixture.apiSecret),
      },
      body,
    })
    return parseResponse<TResponse>(await this.fixture.respond({ request }))
  }

  private sign(path: string, nonce: string, postData: string, secret: string): string {
    const hash = crypto
      .createHash('sha256')
      .update(nonce + postData)
      .digest()

    const message = Buffer.concat([Buffer.from(path), hash])

    return crypto
      .createHmac('sha512', Buffer.from(secret, 'base64'))
      .update(message)
      .digest('base64')
  }
}
