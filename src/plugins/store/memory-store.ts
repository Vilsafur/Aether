import type { BasePlugin } from '../../contracts/BasePlugin.js'
import type { Candle, Interval } from '../../contracts/Exchange.js'
import type { Store } from '../../contracts/Store.js'
import type { Pair } from '../../core/Pair.js'

class MemoryStore implements Store {
  private readonly candles: Map<string, Map<number, Candle>> = new Map()
  async saveCandle(
    exchange: string,
    pair: Pair,
    timestamp: number,
    interval: Interval,
    candle: Candle,
  ): Promise<void> {
    if (!Number.isSafeInteger(timestamp) || timestamp !== candle.timestamp) {
      throw new RangeError('Invalid candle timestamp')
    }
    const key = JSON.stringify([exchange, pair.toString(), interval])
    let series = this.candles.get(key)
    if (!series) {
      series = new Map()
      this.candles.set(key, series)
    }
    series.set(timestamp, { ...candle })
  }

  async getCandles(
    exchange: string,
    pair: Pair,
    interval: Interval,
    since?: Date,
    until?: Date,
  ): Promise<Candle[]> {
    const key = JSON.stringify([exchange, pair.toString(), interval])
    const series = this.candles.get(key)
    if (!series) return []
    const start = since?.getTime() ?? -Infinity
    const end = until?.getTime() ?? Infinity
    return Array.from(series.values())
      .filter(({ timestamp }) => timestamp >= start && timestamp < end)
      .sort((a, b) => a.timestamp - b.timestamp)
      .map((candle) => ({ ...candle }))
  }
}

const plugin: BasePlugin = {
  name: 'memory',
  type: 'store',
  version: '1.0.0',

  setup(app) {
    app.stores.register('memory', new MemoryStore())
  },
}

export default plugin
