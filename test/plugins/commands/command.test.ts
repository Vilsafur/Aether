import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Candle, Interval } from '../../../src/contracts/Exchange.js'
import { AppContext } from '../../../src/core/AppContext.js'
import { Pair } from '../../../src/core/Pair.js'
import commandPlugin from '../../../src/plugins/commands/analyze-command.js'
import feesPlugin from '../../../src/plugins/commands/retrieve-fees-command.js'

beforeEach(() => {
  for (const key of ['PLUGIN_EXCHANGE', 'PLUGIN_STRATEGY', 'PLUGIN_STORE', 'PLUGIN_NOTIFIER']) {
    vi.stubEnv(key, undefined)
  }
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('command plugin', () => {
  it('registers the analyze command', () => {
    const app = new AppContext()

    commandPlugin.setup(app)

    expect(app.commands.list()).toEqual(['analyze'])

    const command = app.commands.get('analyze')

    expect(command.name).toBe('analyze <pair>')
    expect(command.description).toBe('Analyse un couple de devises avec une stratégie')
    expect(command.options).toEqual([
      {
        flags: '-e, --exchange <name>',
        description: 'Exchange à utiliser',
        defaultValue: 'fake',
      },
      {
        flags: '-s, --strategy <name>',
        description: 'Stratégie à utiliser',
        defaultValue: 'trend-following',
      },
      {
        flags: '-n, --notifier <name>',
        description: 'Notifier à utiliser',
        defaultValue: 'console',
      },
    ])
  })

  it('throws when pair is missing', async () => {
    const app = new AppContext()

    commandPlugin.setup(app)

    const command = app.commands.get('analyze')

    await expect(
      command.run({
        args: {
          values: [],
        },
        options: {},
      }),
    ).rejects.toThrow('Le couple de devises est obligatoire.')
  })

  it('runs analyze flow with custom services', async () => {
    const app = new AppContext()

    const analyze = vi.fn(async () => ({
      action: 'hold' as const,
      confidence: 0.5,
      reason: 'Pas assez de signal',
    }))
    const send = vi.fn(async () => {})

    app.exchanges.register('fake', {
      getCandles: vi.fn(async () => []),
      isPairSupported: vi.fn(async () => true),
      getSupportedPairs: vi.fn(async () => [Pair.fromString('ETH/USDT')]),
      getPairHistoricalName: vi.fn(async () => 'ETH-USDT'),
      getFee: vi.fn(async () => 0.4),
    })
    app.strategies.register('rsi', { analyze })
    app.notifiers.register('telegram', { send })
    app.stores.register('memory', {
      getCandles: vi.fn(async () => []),
      saveCandle: vi.fn(
        async (
          _exchange: string,
          _pair: Pair,
          _timestamp: number,
          _interval: Interval,
          _candle: Candle,
        ) => {},
      ),
    })

    commandPlugin.setup(app)

    const command = app.commands.get('analyze')

    await command.run({
      args: {
        values: ['ETH/USDT'],
      },
      options: {
        exchange: 'fake',
        strategy: 'rsi',
        notifier: 'telegram',
      },
    })

    expect(analyze).toHaveBeenCalledWith({
      asOf: expect.any(Number),
      exchange: 'fake',
      store: 'memory',
      pair: Pair.fromString('ETH/USDT'),
    })
    expect(send).toHaveBeenCalledWith('Décision pour ETH/USDT : HOLD - Pas assez de signal')
  })
})

function setupCommands() {
  const app = new AppContext()
  const isPairSupported = vi.fn(async () => true)
  const getPairHistoricalName = vi.fn(async () => 'ETHUSDT')
  const getFee = vi.fn(async () => 0.4)
  const getCandles = vi.fn(async () => [])
  const analyze = vi.fn(async () => ({
    action: 'buy' as const,
    confidence: 0.75,
    reason: 'Signal de test',
  }))
  const send = vi.fn(async () => {})

  app.exchanges.register('fake', {
    isPairSupported,
    getPairHistoricalName,
    getFee,
    getCandles: vi.fn(async () => []),
    getSupportedPairs: vi.fn(async () => []),
  })
  app.stores.register('memory', { getCandles, saveCandle: vi.fn(async () => {}) })
  app.strategies.register('trend-following', { analyze })
  app.notifiers.register('console', { send })
  commandPlugin.setup(app)
  feesPlugin.setup(app)

  const run = (name: string) =>
    app.commands.get(name).run({ args: { values: ['ETH/USDT'] }, options: {} })

  return { run, isPairSupported, getPairHistoricalName, getFee, getCandles, analyze, send }
}

describe.each(['analyze', 'retrieve-fees'])('%s pair validation', (name) => {
  it.each(['unsupported', 'rejected'])('stops when pair validation is %s', async (failure) => {
    const { run, isPairSupported, getPairHistoricalName, getFee, getCandles, analyze, send } =
      setupCommands()
    const error = new Error('validation unavailable')
    if (failure === 'unsupported') {
      isPairSupported.mockResolvedValueOnce(false)
      await expect(run(name)).rejects.toThrow("ETH/USDT n'est pas supporté par l'exchange fake")
    } else {
      isPairSupported.mockRejectedValueOnce(error)
      await expect(run(name)).rejects.toBe(error)
    }

    expect(isPairSupported).toHaveBeenCalledExactlyOnceWith(Pair.fromString('ETH/USDT'))
    for (const downstream of [getPairHistoricalName, getFee, getCandles, analyze, send]) {
      expect(downstream).not.toHaveBeenCalled()
    }
  })
})

it('runs analyze once with default services for a supported pair', async () => {
  const { run, analyze, send } = setupCommands()
  await run('analyze')
  expect(analyze).toHaveBeenCalledExactlyOnceWith({
    asOf: expect.any(Number),
    exchange: 'fake',
    store: 'memory',
    pair: Pair.fromString('ETH/USDT'),
  })
  expect(send).toHaveBeenCalledExactlyOnceWith('Décision pour ETH/USDT : BUY - Signal de test')
})

it('retrieves fees once with the historical name for a supported pair', async () => {
  const { run, getPairHistoricalName, getFee, send } = setupCommands()
  await run('retrieve-fees')
  expect(getPairHistoricalName).toHaveBeenCalledOnce()
  expect(getFee).toHaveBeenCalledExactlyOnceWith(new Pair('ETH', 'USDT', 'ETHUSDT'))
  expect(send).toHaveBeenCalledOnce()
})
