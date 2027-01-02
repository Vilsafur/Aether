import { expect, it, vi } from 'vitest'
import type { Candle } from '../../../src/contracts/Exchange.js'
import { AppContext } from '../../../src/core/AppContext.js'
import { Pair } from '../../../src/core/Pair.js'
import memory from '../../../src/plugins/store/memory-store.js'
import sqlite from '../../../src/plugins/store/sqlite-store.js'

function candle(timestamp: number, price: number): Candle {
  return { timestamp, open: price, high: price, low: price, close: price, volume: 1, vwap: price }
}

it.each([
  memory,
  sqlite,
])('$name isolates series and returns ordered snapshots in [since, until)', async (plugin) => {
  const app = new AppContext()
  vi.spyOn(app.config, 'get').mockReturnValue(':memory:')
  app.notifiers.register('console', { send: async () => {} })
  await plugin.setup(app)
  try {
    const store = app.stores.get(plugin.name)
    const pair = Pair.fromString('BTC/EUR')
    const t = Date.UTC(2025, 0, 1)
    const day = 86400000
    const intervals = ['1h', '4h', '1d'] as const
    const exchanges = ['fake', 'kraken']
    for (const [i, exchange] of exchanges.entries()) {
      for (const [j, interval] of intervals.entries()) {
        const price = 1 + i * 3 + j
        for (const offset of [2, 0, 1]) {
          const timestamp = t + offset * day
          const input = candle(timestamp, price)
          await store.saveCandle(exchange, pair, timestamp, interval, input)
          input.close = 0
        }
      }
    }
    for (const [i, exchange] of exchanges.entries()) {
      for (const [j, interval] of intervals.entries()) {
        const price = 1 + i * 3 + j
        const first = candle(t, price)
        const middle = candle(t + day, price + 100)
        const last = candle(t + 2 * day, price)
        await store.saveCandle(exchange, pair, middle.timestamp, interval, middle)
        const all = await store.getCandles(exchange, pair, interval)
        expect(all).toEqual([first, middle, last])
        for (const item of all) item.close = 0
        expect(
          await store.getCandles(
            exchange,
            pair,
            interval,
            new Date(t + day),
            new Date(t + 2 * day),
          ),
        ).toEqual([middle])
        expect(
          await store.getCandles(exchange, pair, interval, undefined, new Date(t + day)),
        ).toEqual([first])
        expect(
          await store.getCandles(exchange, pair, interval, new Date(t + day), new Date(t + day)),
        ).toEqual([])
      }
    }
    await expect(store.saveCandle('fake', pair, t, '1h', candle(t + 1, 42))).rejects.toThrow(
      'timestamp',
    )
    expect(await store.getCandles('fake', Pair.fromString('ETH/EUR'), '1h')).toEqual([])
  } finally {
    await plugin.stop?.(app)
  }
})
