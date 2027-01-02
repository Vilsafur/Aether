import type { Candle } from '../contracts/Exchange.js'
import { getIntervalInMin } from './kraken-client.js'

// Smallest samples consumed by the current Trend Following indicators.
export const requiredBars = { '1d': 220, '4h': 50, '1h': 21 } as const
export type DecisionInterval = keyof typeof requiredBars

export function validCandle(row: Candle): boolean {
  const { timestamp, open, high, low, close, volume, vwap } = row
  if (
    !Number.isSafeInteger(timestamp) ||
    timestamp <= 0 ||
    ![open, high, low, close, volume, vwap].every(Number.isFinite) ||
    low <= 0 ||
    low > Math.min(open, close) ||
    high < Math.max(open, close)
  )
    return false
  // A Kraken interval with no trades is flat, with zero volume and VWAP.
  return volume === 0 ? high === low && vwap === 0 : volume > 0 && vwap >= low && vwap <= high
}

export function windowIssue(
  rows: Candle[],
  interval: DecisionInterval,
  asOf: number,
): string | undefined {
  const step = getIntervalInMin(interval) * 60_000
  const end = Math.floor(asOf / step) * step
  const start = end - requiredBars[interval] * step
  const seen = new Set<number>()
  for (const row of rows) {
    if (row.timestamp < start || row.timestamp >= end || row.timestamp + step > asOf) continue
    if (!validCandle(row) || row.timestamp % step !== 0) return 'bougie invalide'
    if (seen.has(row.timestamp)) return 'horodatage en double'
    seen.add(row.timestamp)
  }
  if (!seen.has(end - step)) return 'dernière clôture absente'
  if (seen.size !== requiredBars[interval]) return 'fenêtre incomplète'
  return undefined
}
