import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Candle } from '../../../src/contracts/Exchange.js'
import type { Notifier } from '../../../src/contracts/Notifier.js'
import type { Store } from '../../../src/contracts/Store.js'
import { AppContext } from '../../../src/core/AppContext.js'
import { Pair } from '../../../src/core/Pair.js'
import alwaysBuy from '../../../src/plugins/strategies/always-buy.js'
import trendFollowing from '../../../src/plugins/strategies/trend-following.js'

const pair = Pair.fromString('BTC/EUR')
const asOf = Date.UTC(2026, 0, 1)
const hour = 3_600_000

// Linear closes ending at 500. The latest candle closes exactly at the decision time.
function series(count: number, hours: number, slope: number): Candle[] {
  return Array.from({ length: count }, (_, i) => {
    const close = 500 - (count - 1 - i) * slope
    return {
      timestamp: asOf - (count - i) * hours * hour,
      open: close,
      close,
      high: close + 1,
      low: close - 1,
      volume: 5,
      vwap: close,
    }
  })
}

function windows(daily = 1, h4 = 1, h1 = 1) {
  return {
    '1d': series(220, 24, daily),
    '4h': series(50, 4, h4),
    '1h': series(21, 1, h1),
  }
}

async function setup(data: ReturnType<typeof windows>, now?: () => number) {
  const app = new AppContext(now)
  const send = vi.fn<Notifier['send']>().mockResolvedValue(undefined)
  const getCandles = vi.fn<Store['getCandles']>(async (_, _pair, interval) => {
    if (interval === '1d' || interval === '4h' || interval === '1h') return data[interval]
    throw new Error(`Unexpected interval ${interval}`)
  })
  app.stores.register(app.config.get('plugin.store'), { getCandles, saveCandle: vi.fn() })
  app.notifiers.register(app.config.get('plugin.notifier'), { send })
  await trendFollowing.setup(app)
  return { strategy: app.strategies.get('trend-following'), send, getCandles }
}

describe('trend-following', () => {
  it('replays one UTC instant across three windows regardless of clock drift and future rows', async () => {
    const instant = asOf + 30 * 60_000
    const clock = vi.fn(() => instant)
    const data = windows()
    const { strategy, getCandles, send } = await setup(data, clock)
    const baseline = await strategy.analyze({ pair })
    expect(clock).toHaveBeenCalledOnce()
    expect(
      getCandles.mock.calls.map(([, , interval, since, until]) => [interval, since, until]),
    ).toEqual([
      ['1d', new Date(asOf - 230 * 24 * hour), new Date(asOf)],
      ['4h', new Date(asOf - 120 * 4 * hour), new Date(asOf)],
      ['1h', new Date(asOf - 60 * hour), new Date(asOf)],
    ])
    for (const rows of Object.values(data)) {
      for (const timestamp of [asOf - 1, asOf, asOf + 24 * hour]) {
        rows.push({ timestamp, open: 2, close: 2, high: 3, low: 1, vwap: 2, volume: 1 })
      }
    }
    clock.mockReturnValue(asOf + 365 * 24 * hour)
    await expect(strategy.analyze({ pair, asOf: instant })).resolves.toEqual(baseline)
    expect(clock).toHaveBeenCalledOnce()
    expect(send).toHaveBeenCalledWith('Bougies récupérées | interval=1h | total=24 | valides=21')
  })

  it.each([
    NaN,
    Infinity,
    -1,
    1.5,
    Number.MAX_SAFE_INTEGER,
  ])('rejects invalid decision time %s before reading', async (invalid) => {
    const { strategy, getCandles } = await setup(windows())
    await expect(strategy.analyze({ pair, asOf: invalid })).rejects.toThrow('timestamp')
    expect(getCandles).not.toHaveBeenCalled()
  })

  it('scopes every timeframe to the requested exchange', async () => {
    const { strategy, getCandles } = await setup(windows())
    await strategy.analyze({ pair, exchange: 'custom' })
    expect(getCandles.mock.calls.map(([exchange]) => exchange)).toEqual([
      'custom',
      'custom',
      'custom',
    ])
  })

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(asOf)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    { slope: 1, direction: 'bullish', action: 'buy', confidence: 0.94 },
    { slope: -1, direction: 'bearish', action: 'sell', confidence: 0.92 },
    { slope: 0, direction: 'neutral', action: 'hold', confidence: 0.9 },
  ])('returns $action for three $direction windows at minimum sample size', async ({
    slope,
    direction,
    action,
    confidence,
  }) => {
    const { strategy, send, getCandles } = await setup(windows(slope, slope, slope))
    const decision = await strategy.analyze({ pair })
    const summary = `daily=${direction} | h4=${direction} | h1=${direction} | action=${action} | confidence=${confidence}`
    expect(decision).toEqual({ action, confidence, reason: `Trend Following BTC/EUR | ${summary}` })
    expect(send).toHaveBeenLastCalledWith(`Décision stratégie | pair=BTC/EUR | ${summary}`)
    expect(
      getCandles.mock.calls.map(([, requestedPair, interval]) => [requestedPair, interval]),
    ).toEqual([
      [pair, '1d'],
      [pair, '4h'],
      [pair, '1h'],
    ])
  })

  it.each([
    '1d',
    '4h',
    '1h',
  ] as const)('holds when %s lacks one distinct candle', async (interval) => {
    const data = windows()
    const rows = data[interval]
    const minimum = rows.length
    rows.shift()
    const duplicate = rows[0]
    if (!duplicate) throw new Error('Missing fixture')
    rows.push({ ...duplicate })
    const { strategy, send } = await setup(data)
    await expect(strategy.analyze({ pair })).resolves.toMatchObject({
      action: 'hold',
      confidence: 1,
    })
    expect(send).toHaveBeenCalledWith(
      `Pas assez de bougies ${interval.toUpperCase()} : ${minimum - 1}/${minimum}`,
    )
  })

  it('holds on divergent signals even when the daily and hourly trends agree', async () => {
    const { strategy } = await setup(windows(1, -1, 1))
    await expect(strategy.analyze({ pair })).resolves.toMatchObject({
      action: 'hold',
      confidence: 0.9,
      reason: expect.stringContaining('daily=bullish | h4=bearish | h1=bullish'),
    })
  })

  it('replays the same decision after sorting and rejecting corrupt rows', async () => {
    const data = windows()
    const { strategy, send } = await setup(data)
    const reference = await strategy.analyze({ pair })
    const errors = [
      { timestamp: 0 },
      { volume: Number.NaN },
      { volume: -1 },
      { vwap: 0 },
      { open: 0 },
      { high: 0 },
      { low: 0 },
      { close: 0 },
      { high: 1 },
      { open: 600 },
      { close: 600 },
      { open: 1 },
      { close: 1 },
    ]
    const corrupted = series(errors.length, 1, 0).map((row, i) => ({
      ...row,
      timestamp: row.timestamp - 21 * hour,
      ...errors[i],
    }))
    data['1h'] = [...data['1h'].reverse(), ...corrupted]
    await expect(strategy.analyze({ pair })).resolves.toEqual(reference)
    expect(send).toHaveBeenCalledWith('Bougies récupérées | interval=1h | total=34 | valides=21')
  })

  it('propagates store errors without reporting a decision', async () => {
    const { strategy, send, getCandles } = await setup(windows())
    getCandles.mockRejectedValueOnce(new Error('Store unavailable'))
    await expect(strategy.analyze({ pair })).rejects.toThrow('Store unavailable')
    expect(send).not.toHaveBeenCalledWith(expect.stringContaining('Décision stratégie'))
  })
})

it('registers always-buy and identifies the requested pair without any market input', async () => {
  const app = new AppContext()
  await alwaysBuy.setup(app)
  await expect(app.strategies.get('always-buy').analyze({ pair })).resolves.toEqual({
    action: 'buy',
    confidence: 0.75,
    reason: 'Stratégie de test : achat systématique sur BTC/EUR',
  })
})
