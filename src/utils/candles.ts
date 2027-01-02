import type { Candle, Exchange, Interval } from '../contracts/Exchange.js'
import type { Notifier } from '../contracts/Notifier.js'
import type { Store } from '../contracts/Store.js'
import type { Pair } from '../core/Pair.js'
import { getIntervalInMin } from './kraken-client.js'
import { validCandle, windowIssue } from './market-window.js'

export function validateAsOf(value: number): number {
  if (!Number.isSafeInteger(value) || value <= 0 || !Number.isFinite(new Date(value).getTime())) {
    throw new RangeError('Invalid decision timestamp')
  }
  return value
}

/** UTC range of candle opens whose close is known by asOf. */
export function candleWindow(asOf: number, interval: Interval, count: number) {
  const duration = getIntervalInMin(interval) * 60_000
  const until = Math.floor(validateAsOf(asOf) / duration) * duration
  return { since: until - count * duration, until, duration }
}

export const retrieveCandles = async (
  exchange: Exchange,
  notifier: Notifier,
  store: Store,
  pair: Pair,
  interval: Interval,
  exchangeName: string,
  asOf = Date.now(),
  signal?: AbortSignal,
): Promise<Candle[]> => {
  validateAsOf(asOf)
  const intervalInMinutes = getIntervalInMin(interval)
  const intervalInMilliseconds = intervalInMinutes * 60_000

  signal?.throwIfAborted()
  const candles = signal
    ? await exchange.getCandles(pair, intervalInMinutes, signal)
    : await exchange.getCandles(pair, intervalInMinutes)
  signal?.throwIfAborted()

  if (candles.length === 0) {
    await notifier.send(
      `Aucune bougie trouvée pour le couple de devises ${pair} sur l'exchange ${exchangeName}.`,
    )
    return []
  }

  const closedCandles = candles.filter((candle) => {
    const candleClosingTimestamp = candle.timestamp + intervalInMilliseconds

    return (
      Number.isSafeInteger(candle.timestamp) &&
      candle.timestamp > 0 &&
      candleClosingTimestamp <= asOf
    )
  })

  if (closedCandles.length === 0) {
    await notifier.send(
      `Aucune bougie clôturée trouvée pour le couple de devises ${pair} sur l'exchange ${exchangeName} avec l'interval ${interval}.`,
    )
    return []
  }

  if (closedCandles.some((row) => !validCandle(row))) {
    await notifier.send(`Bougie invalide pour ${pair} sur ${exchangeName} (${interval})`)
    return []
  }

  for (const candle of closedCandles) {
    await store.saveCandle(exchangeName, pair, candle.timestamp, interval, candle)
    signal?.throwIfAborted()
  }

  const ignoredCandlesCount = candles.length - closedCandles.length

  await notifier.send(
    `Récupération des bougies pour le couple de devises ${pair} sur l'exchange ${exchangeName} avec l'interval ${interval} effectuée avec succès. Bougies reçues : ${candles.length}, bougies clôturées enregistrées : ${closedCandles.length}, bougies ouvertes ignorées : ${ignoredCandlesCount}.`,
  )
  return closedCandles
}

// Validate each fresh response independently of the cache. An old cached row
// must never hide a gap in the current collection.
export async function collectDecisionWindows(
  exchange: Exchange,
  notifier: Notifier,
  store: Store,
  pair: Pair,
  exchangeName: string,
  asOf: number,
  signal?: AbortSignal,
): Promise<boolean> {
  for (const interval of ['1d', '4h', '1h'] as const) {
    const rows = await retrieveCandles(
      exchange,
      notifier,
      store,
      pair,
      interval,
      exchangeName,
      asOf,
      signal,
    )
    signal?.throwIfAborted()
    const issue = windowIssue(rows, interval, asOf)
    if (issue) {
      await notifier.send(
        `Analyse bloquée pour ${pair} sur ${exchangeName} (${interval}) : ${issue}`,
      )
      return false
    }
  }
  return true
}
