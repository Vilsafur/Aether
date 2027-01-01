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
  const getCandles = vi.fn<Exchange['getCandles']>().mockResolvedValue([candle])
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
  app.stores.register(key, { saveCandle, getCandles: vi.fn() })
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
    getCandles.mockResolvedValueOnce([candle]).mockRejectedValueOnce(error)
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
    ['1d', '4h', '1h'].map((interval) => [
      custom ? 'override' : 'default',
      pair,
      candle.timestamp,
      interval,
      candle,
    ]),
  )
  const selected = custom ? 'override' : 'default'
  expect(analyze).toHaveBeenCalledExactlyOnceWith({
    pair,
    asOf: now,
    exchange: selected,
    store: selected,
  })
  expect(saveCandle.mock.invocationCallOrder[2]).toBeLessThan(
    analyze.mock.invocationCallOrder[0] ?? 0,
  )
})

it('announces the decision and starts the next bot cycle exactly one hour after the first', async () => {
  const { run, getCandles, send, analyze } = setup('bot')
  const stop = new Error('second cycle interrupted')
  getCandles.mockRejectedValue(stop)
  for (let i = 0; i < 3; i++) getCandles.mockResolvedValueOnce([candle])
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
  getCandles.mockImplementation(async () => {
    vi.setSystemTime(now + 86_400_000)
    return [candle, { ...candle, timestamp: now }]
  })
  await run()
  expect(saveCandle).toHaveBeenCalledTimes(3)
  expect(analyze).toHaveBeenCalledExactlyOnceWith({
    pair,
    asOf: now,
    exchange: 'default',
    store: 'default',
  })
})
