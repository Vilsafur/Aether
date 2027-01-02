import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Exchange } from '../../../src/contracts/Exchange.js'
import type { Store } from '../../../src/contracts/Store.js'
import { AppContext } from '../../../src/core/AppContext.js'
import { Pair } from '../../../src/core/Pair.js'
import bot from '../../../src/plugins/commands/bot-command.js'
import check from '../../../src/plugins/commands/check-strategy-command.js'

const now = Date.UTC(2026, 0, 2)
const pair = Pair.fromString('ETH/EUR')
const candle = {
  timestamp: now - 86_400_000,
  open: 10,
  high: 12,
  low: 9,
  close: 11,
  volume: 5,
  vwap: 11,
}

function rows(minutes: number) {
  const count = minutes === 1440 ? 220 : minutes === 240 ? 50 : 21
  return Array.from({ length: count }, (_, i) => ({
    ...candle,
    timestamp: now - (count - i) * minutes * 60000,
  }))
}

beforeEach(() => {
  vi.useFakeTimers({ now })
  for (const key of ['EXCHANGE', 'STRATEGY', 'NOTIFIER', 'STORE']) {
    vi.stubEnv(`PLUGIN_${key}`, 'default')
  }
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

function setup(name: string, custom = false) {
  const app = new AppContext()
  const key = custom ? 'override' : 'default'
  const isPairSupported = vi.fn<Exchange['isPairSupported']>().mockResolvedValue(true)
  const getCandles = vi
    .fn<Exchange['getCandles']>()
    .mockImplementation(async (_, minutes) => rows(minutes))
  const saveCandle = vi.fn<Store['saveCandle']>().mockResolvedValue(undefined)
  const send = vi.fn(async (_message: string) => {})
  const analyze = vi.fn(async () => ({
    action: 'hold' as const,
    confidence: 0.7,
    reason: 'Stable',
  }))
  app.exchanges.register(key, {
    getCandles,
    isPairSupported,
    getPairHistoricalName: vi.fn(),
    getFee: vi.fn(),
    getSupportedPairs: vi.fn(),
  })
  app.stores.register(key, {
    saveCandle,
    getCandles: vi.fn(async (_exchange, _pair, interval) =>
      rows(interval === '1d' ? 1440 : interval === '4h' ? 240 : 60),
    ),
  })
  app.strategies.register(key, { analyze })
  app.notifiers.register(key, { send })
  bot.setup(app)
  check.setup(app)
  const run = (values = [pair.toString()]) =>
    app.commands.get(name).run({
      args: { values },
      options: custom ? { exchange: key, store: key, strategy: key, notifier: key } : {},
    })
  return { run, isPairSupported, getCandles, saveCandle, send, analyze }
}

describe.each(['bot', 'check-strategy'])('%s', (name) => {
  it('rejects a missing pair before consulting the exchange', async () => {
    const { run, isPairSupported } = setup(name)
    await expect(run([])).rejects.toThrow('obligatoire')
    expect(isPairSupported).not.toHaveBeenCalled()
  })

  it('rejects unsupported pairs before fetching or analyzing', async () => {
    const { run, isPairSupported, getCandles, analyze } = setup(name)
    isPairSupported.mockResolvedValue(false)
    await expect(run()).rejects.toThrow("ETH/EUR n'est pas supporté")
    expect(isPairSupported).toHaveBeenCalledExactlyOnceWith(pair)
    expect(getCandles).not.toHaveBeenCalled()
    expect(analyze).not.toHaveBeenCalled()
  })

  it('propagates collection failures without analyzing partial data', async () => {
    const { run, getCandles, analyze } = setup(name)
    const error = new Error('market data unavailable')
    getCandles.mockResolvedValueOnce(rows(1440)).mockRejectedValueOnce(error)
    await expect(run()).rejects.toBe(error)
    expect(getCandles).toHaveBeenCalledTimes(2)
    expect(analyze).not.toHaveBeenCalled()
  })
})

it.each([
  true,
  false,
])('collects three intervals before check-strategy (custom services: %s)', async (custom) => {
  const { run, getCandles, saveCandle, analyze } = setup('check-strategy', custom)
  await run()
  expect(getCandles.mock.calls).toEqual([
    [pair, 1440],
    [pair, 240],
    [pair, 60],
  ])
  expect(saveCandle.mock.calls).toEqual(
    (
      [
        ['1d', 1440],
        ['4h', 240],
        ['1h', 60],
      ] as const
    ).flatMap(([interval, minutes]) =>
      rows(minutes).map((row) => [
        custom ? 'override' : 'default',
        pair,
        row.timestamp,
        interval,
        row,
      ]),
    ),
  )
  const selected = custom ? 'override' : 'default'
  expect(analyze).toHaveBeenCalledExactlyOnceWith({
    pair,
    asOf: now,
    exchange: selected,
    store: selected,
  })
  expect(saveCandle.mock.invocationCallOrder[290]).toBeLessThan(
    analyze.mock.invocationCallOrder[0] ?? 0,
  )
})

it('announces the decision and starts the next bot cycle exactly one hour after the first', async () => {
  const { run, getCandles, send, analyze } = setup('bot')
  const stop = new Error('second cycle interrupted')
  getCandles.mockRejectedValue(stop)
  for (const minutes of [1440, 240, 60]) getCandles.mockResolvedValueOnce(rows(minutes))
  analyze.mockImplementationOnce(async () => {
    vi.setSystemTime(now + 2_000)
    return { action: 'hold', confidence: 0.7, reason: 'Stable' }
  })
  const interrupted = expect(run()).rejects.toBe(stop)
  await vi.advanceTimersByTimeAsync(0)
  expect(send).toHaveBeenCalledWith('Décision pour ETH/EUR : HOLD - Stable')
  expect(send).toHaveBeenCalledWith('Attente de 3598s avant la prochaine exécution')
  await vi.advanceTimersByTimeAsync(3_597_999)
  expect(getCandles.mock.calls).toEqual([
    [pair, 1440],
    [pair, 240],
    [pair, 60],
  ])
  await vi.advanceTimersByTimeAsync(1)
  await interrupted
  expect(getCandles).toHaveBeenNthCalledWith(4, pair, 1440)
  expect(analyze).toHaveBeenCalledExactlyOnceWith({
    pair,
    asOf: now,
    exchange: 'default',
    store: 'default',
  })
  expect(vi.getTimerCount()).toBe(0)
})

it('propagates a rejected strategy after collection', async () => {
  const { run, analyze } = setup('check-strategy')
  analyze.mockRejectedValueOnce(new Error('strategy failed'))
  await expect(run()).rejects.toThrow('strategy failed')
})

it('uses the pre-collection instant for all intervals and the decision', async () => {
  const { run, getCandles, saveCandle, analyze } = setup('check-strategy')
  getCandles.mockImplementation(async (_pair, minutes) => {
    vi.setSystemTime(now + 86_400_000)
    const interval = minutes === 1440 ? 86_400_000 : minutes === 240 ? 14_400_000 : 3_600_000
    const count = minutes === 1440 ? 220 : minutes === 240 ? 50 : 21
    const end = Math.floor(now / interval) * interval
    return Array.from({ length: count }, (_, index) => {
      const close = 10 + index / 100
      return {
        timestamp: end - (count - index) * interval,
        open: close,
        high: close + 1,
        low: close - 1,
        close,
        volume: 5,
        vwap: close,
      }
    })
  })
  await run()
  expect(saveCandle).toHaveBeenCalledTimes(291)
  expect(saveCandle.mock.calls.every(([, , timestamp]) => timestamp < now)).toBe(true)
  expect(analyze).toHaveBeenCalledExactlyOnceWith({
    pair,
    asOf: now,
    exchange: 'default',
    store: 'default',
  })
})

describe.each([1440, 240, 60])('missing %i minute data', (target) => {
  it.each([
    'empty',
    'gap',
    'stale',
    'open',
    'invalid',
    'duplicate',
  ])('blocks a %s response even with prior cached data', async (failure) => {
    const { run, getCandles, analyze, send } = setup('check-strategy')
    getCandles.mockImplementation(async (_, minutes) => {
      const data = rows(minutes)
      if (minutes !== target) return data
      switch (failure) {
        case 'empty':
          return []
        case 'open':
          return [{ ...candle, timestamp: now }]
        case 'gap':
          return data.filter((_, i) => i !== 2)
        case 'stale':
          return data.map((row) => ({ ...row, timestamp: row.timestamp - minutes * 60000 }))
        case 'duplicate':
          return data.concat(data.slice(-1))
        default:
          return data.map((row) => ({ ...row, volume: -1 }))
      }
    })
    await run()
    expect(analyze).not.toHaveBeenCalled()
    expect(send).toHaveBeenLastCalledWith(expect.stringContaining('Analyse bloquée'))
  })
})
