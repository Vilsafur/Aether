import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Exchange, Interval } from '../../src/contracts/Exchange.js'
import type { Store } from '../../src/contracts/Store.js'
import { Pair } from '../../src/core/Pair.js'
import { retrieveCandles } from '../../src/utils/candles.js'

const now = Date.UTC(2026, 0, 2)
const pair = Pair.fromString('ETH/EUR')
const candle = (timestamp: number) => ({
  timestamp,
  open: 10,
  high: 12,
  low: 9,
  close: 11,
  volume: 5,
  vwap: 11,
})

beforeEach(() => {
  vi.useFakeTimers({ now })
})

afterEach(() => {
  vi.useRealTimers()
})

function setup() {
  const getCandles = vi.fn<Exchange['getCandles']>()
  const exchange: Exchange = {
    getCandles,
    isPairSupported: vi.fn(),
    getSupportedPairs: vi.fn(),
    getPairHistoricalName: vi.fn(),
    getFee: vi.fn(),
  }
  const saveCandle = vi.fn<Store['saveCandle']>().mockResolvedValue(undefined)
  const send = vi.fn(async (_message: string) => {})
  const retrieve = (interval: Interval) =>
    retrieveCandles(
      exchange,
      { send },
      { saveCandle, getCandles: vi.fn() },
      pair,
      interval,
      'fixture',
    )
  return { getCandles, saveCandle, send, retrieve }
}

const intervals: Record<Interval, number> = {
  '1m': 1,
  '5m': 5,
  '15m': 15,
  '1h': 60,
  '4h': 240,
  '1d': 1440,
}

it.each(
  Object.keys(intervals) as Interval[],
)('stores only candles closed by the exact %s boundary', async (interval) => {
  const { retrieve, getCandles, send, saveCandle } = setup()
  const minutes = intervals[interval]
  const boundary = now - minutes * 60_000
  const closed = candle(boundary)
  getCandles.mockResolvedValue([closed, candle(boundary + 1)])
  await retrieve(interval)
  expect(getCandles).toHaveBeenCalledExactlyOnceWith(pair, minutes)
  expect(saveCandle).toHaveBeenCalledExactlyOnceWith('fixture', pair, boundary, interval, closed)
  expect(send).toHaveBeenCalledExactlyOnceWith(
    expect.stringContaining(
      'Bougies reçues : 2, bougies clôturées enregistrées : 1, bougies ouvertes ignorées : 1',
    ),
  )
})

it.each([
  { candles: [], reason: 'Aucune bougie trouvée' },
  { candles: [candle(now)], reason: 'Aucune bougie clôturée' },
])('notifies without writing when $reason', async ({ candles, reason }) => {
  const { retrieve, getCandles, send, saveCandle } = setup()
  getCandles.mockResolvedValue(candles)
  await retrieve('1h')
  expect(saveCandle).not.toHaveBeenCalled()
  expect(send).toHaveBeenCalledExactlyOnceWith(expect.stringContaining(reason))
})

it('does not announce success or attempt later writes after a storage failure', async () => {
  const { retrieve, getCandles, send, saveCandle } = setup()
  const error = new Error('store unavailable')
  getCandles.mockResolvedValue([candle(now - 120_000), candle(now - 60_000)])
  saveCandle.mockRejectedValueOnce(error)
  await expect(retrieve('1m')).rejects.toBe(error)
  expect(saveCandle).toHaveBeenCalledTimes(1)
  expect(send).not.toHaveBeenCalled()
})

it('freezes the cut-off before a request that returns after the next close', async () => {
  const { retrieve, getCandles, saveCandle } = setup()
  const closed = candle(now - 3_600_000)
  getCandles.mockImplementationOnce(async () => {
    vi.setSystemTime(now + 3_600_000)
    return [closed, candle(now)]
  })
  await retrieve('1h')
  expect(saveCandle).toHaveBeenCalledExactlyOnceWith(
    'fixture',
    pair,
    closed.timestamp,
    '1h',
    closed,
  )
})
