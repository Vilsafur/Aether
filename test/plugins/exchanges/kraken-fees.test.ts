import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FeeRole } from '../../../src/contracts/Exchange.js'
import { AppContext } from '../../../src/core/AppContext.js'
import { Pair } from '../../../src/core/Pair.js'
import fees from '../../../src/plugins/commands/retrieve-fees-command.js'
import fake from '../../../src/plugins/exchanges/fake-exchange.js'
import kraken from '../../../src/plugins/exchanges/kraken-exchange.js'
import { KrakenClient } from '../../../src/utils/kraken-client.js'

const pair = new Pair('XBT', 'USD', 'XXBTZUSD')
const common = { XXBTZUSD: { fee: '0.1000' } }
const split = { fees: common, fees_maker: { XXBTZUSD: { fee: '0.0250' } } }

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function rate(result: unknown, role?: FeeRole, error: string[] = []) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw new Error('Network disabled')
    }),
  )
  vi.spyOn(KrakenClient.prototype, 'privateRequest').mockResolvedValue({ result, error })
  const app = new AppContext()
  await kraken.setup(app)
  return app.exchanges.get('kraken').getFee(pair, role)
}

describe('Kraken TradeVolume percentage to coefficient', () => {
  it('defaults to taker and reads the requested maker tier', async () => {
    await expect(rate(split)).resolves.toBe(0.001)
    expect(KrakenClient.prototype.privateRequest).toHaveBeenCalledWith('/0/private/TradeVolume', {
      pair: 'XXBTZUSD',
    })
    await expect(rate(split, 'maker')).resolves.toBe(0.00025)
  })

  it('accepts a single schedule, an explicit zero and a maker rebate', async () => {
    await expect(rate({ fees: common }, 'maker')).resolves.toBe(0.001)
    await expect(rate({ fees: { XXBTZUSD: { fee: '0.0000' } } })).resolves.toBe(0)
    await expect(
      rate({ fees: common, fees_maker: { XXBTZUSD: { fee: '-0.0100' } } }, 'maker'),
    ).resolves.toBe(-0.0001)
  })

  it.each([
    undefined,
    null,
    '',
    ' ',
    0,
    '0,1000',
    '0.1%',
    '0.1junk',
    'Infinity',
    'NaN',
    '-0.01',
    '101',
  ])('rejects invalid taker fee %s', async (fee) => {
    await expect(rate({ fees: { XXBTZUSD: { fee } } })).rejects.toThrow(/Kraken/)
  })

  it('rejects API failures, missing tiers and mismatched pairs', async () => {
    await expect(rate(undefined, 'taker', ['EGeneral'])).rejects.toThrow('EGeneral')
    await expect(rate({})).rejects.toThrow(/absent/)
    await expect(
      rate({ fees: common, fees_maker: { OTHER: { fee: '0' } } }, 'maker'),
    ).rejects.toThrow(/absent/)
  })
})

describe('retrieve-fees', () => {
  async function setup() {
    const app = new AppContext()
    const send = vi.fn(async () => {})
    app.notifiers.register('console', { send })
    await fake.setup(app)
    await fees.setup(app)
    const run = (role?: string) =>
      app.commands.get('retrieve-fees').run({
        args: { values: ['BTC/EUR'] },
        options: { exchange: 'fake', notifier: 'console', role },
      })
    return { send, run, exchange: app.exchanges.get('fake') }
  }
  it('formats the coefficient once and identifies the selected role', async () => {
    const { run, send, exchange } = await setup()
    await run()
    expect(send).toHaveBeenCalledWith('Frais taker pour BTC/EUR sur fake : 0,10\u00a0%')
    await run('maker')
    expect(send).toHaveBeenCalledWith('Frais maker pour BTC/EUR sur fake : 0,10\u00a0%')
    const getFee = vi.spyOn(exchange, 'getFee').mockResolvedValue(0.00025)
    await run('maker')
    expect(getFee).toHaveBeenCalledWith(expect.any(Pair), 'maker')
    expect(send).toHaveBeenLastCalledWith('Frais maker pour BTC/EUR sur fake : 0,025\u00a0%')
  })
  it('never displays an invalid fee or an unknown role', async () => {
    const { run, send, exchange } = await setup()
    const getFee = vi.spyOn(exchange, 'getFee').mockResolvedValue(Number.NaN)
    await expect(run('other')).rejects.toThrow(/Rôle/)
    expect(getFee).not.toHaveBeenCalled()
    await expect(run()).rejects.toThrow(/Coefficient/)
    expect(send).not.toHaveBeenCalled()
  })
})
