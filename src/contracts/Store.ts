import type { Pair } from '../core/Pair.js'
import type { Candle, Interval } from './Exchange.js'

export interface Store {
  saveCandle(
    exchange: string,
    pair: Pair,
    timestamp: number,
    interval: Interval,
    candle: Candle,
  ): Promise<void>
  /** Ascending unique candle opens in [since, until), scoped to this exchange and interval. */
  getCandles(
    exchange: string,
    pair: Pair,
    interval: Interval,
    since?: Date,
    until?: Date,
  ): Promise<Candle[]>
}
