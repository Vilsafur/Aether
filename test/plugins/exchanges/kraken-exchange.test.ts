import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppContext } from '../../../src/core/AppContext.js'
import { Pair } from '../../../src/core/Pair.js'
import kraken from '../../../src/plugins/exchanges/kraken-exchange.js'
import { KrakenClient } from '../../../src/utils/kraken-client.js'

const origin = 'https://api.kraken.com'
const fees = '/0/private/TradeVolume'
const fixture = () => ({
  apiKey: 'fixture',
  apiSecret: Buffer.from('fixture').toString('base64'),
  respond: vi.fn(async (_input: { request: Request }) => Response.json({ error: [] })),
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('Kraken transport isolation', () => {
  it('reads public data without requesting credentials and rejects fees before fetch', async () => {
    const app = new AppContext()
    const get = vi.spyOn(app.config, 'get').mockImplementation((key) => {
      if (key === 'kraken.baseUrl') return origin
      throw new Error('Unexpected config key')
    })
    const fetch = vi.fn().mockResolvedValue(
      Response.json({
        error: [],
        result: { XBTEUR: { wsname: 'XBT/EUR' } },
      }),
    )
    vi.stubGlobal('fetch', fetch)
    await kraken.setup(app)
    const exchange = app.exchanges.get('kraken')
    const pair = Pair.fromString('XBT/EUR')
    pair.setHistoricalName('XBTEUR')
    expect(await exchange.isPairSupported(pair)).toBe(true)
    await expect(exchange.getFee(pair)).rejects.toThrow('private access disabled')
    expect(get).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith(
      new URL('/0/public/AssetPairs?aclass_base=currency', origin),
      { redirect: 'error', signal: expect.any(AbortSignal) },
    )
  })

  it.each([
    'http://api.kraken.com',
    'https://other.invalid',
    `${origin}:8080`,
    `${origin}@other.invalid`,
    `${origin}/extra`,
  ])('rejects %s', (url) => {
    expect(() => new KrakenClient(url, fixture())).toThrow('origin')
  })

  it('rejects path overrides and caller nonces before transport', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const mock = fixture()
    const client = new KrakenClient(origin, mock)
    for (const path of [
      '//other.invalid',
      '/0/public/../private/TradeVolume',
      'https://other.invalid',
    ]) {
      await expect(client.privateRequest(path)).rejects.toThrow('path')
      await expect(client.publicRequest(path)).rejects.toThrow('path')
    }
    await expect(client.publicRequest(fees)).rejects.toThrow('path')
    await expect(client.privateRequest(fees, { nonce: 1 })).rejects.toThrow('nonce')
    expect(mock.respond).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('keeps increasing nonces across clients, concurrency and clock rollback', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const mock = fixture()
    const now = vi.spyOn(Date, 'now').mockReturnValue(100)
    const a = new KrakenClient(origin, mock)
    const b = new KrakenClient(origin, mock)
    await Promise.all([a.privateRequest(fees), b.privateRequest(fees)])
    now.mockReturnValue(90)
    await a.privateRequest(fees)
    const nonces = []
    for (const [{ request }] of mock.respond.mock.calls) {
      expect(request.url).toBe(origin + fees)
      expect(request.redirect).toBe('error')
      expect(request.headers.get('API-Key')).toBe('fixture')
      expect(request.headers.get('API-Sign')).toBeTruthy()
      nonces.push(Number(new URLSearchParams(await request.text()).get('nonce')))
    }
    expect(nonces).toHaveLength(3)
    expect(nonces[1]).toBeGreaterThan(nonces[0] ?? 0)
    expect(nonces[2]).toBeGreaterThan(nonces[1] ?? 0)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('fails on redirects in both channels', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.redirect('https://other.invalid')))
    const mock = fixture()
    mock.respond.mockResolvedValue(Response.redirect('https://other.invalid'))
    const client = new KrakenClient(origin, mock)
    await expect(client.publicRequest('/0/public/OHLC')).rejects.toThrow('302')
    await expect(client.privateRequest(fees)).rejects.toThrow('302')
  })

  it('sets a bounded deadline on public and private requests', async () => {
    const signal = AbortSignal.abort(new Error('deadline'))
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(signal)
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url, options) => options.signal.throwIfAborted()),
    )
    const mock = fixture()
    mock.respond.mockImplementation(async ({ request }) => {
      request.signal.throwIfAborted()
      return Response.json({})
    })
    const client = new KrakenClient(origin, mock)
    await expect(client.publicRequest('/0/public/OHLC')).rejects.toThrow('deadline')
    await expect(client.privateRequest(fees)).rejects.toThrow('deadline')
    expect(timeout.mock.calls).toEqual([[10000], [10000]])
  })
})
