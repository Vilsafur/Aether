import type { BasePlugin } from '../../contracts/BasePlugin.js'
import type { Candle, Exchange } from '../../contracts/Exchange.js'
import type { AppContext } from '../../core/AppContext.js'
import { Pair } from '../../core/Pair.js'
import { KrakenClient } from '../../utils/kraken-client.js'

type KrakenOHLCResponse = {
  error: string[]
  result: {
    last: number
    [pair: string]: unknown
  }
}

function decimal(value: unknown): number {
  if (typeof value !== 'string' || !/^\d+(?:\.\d+)?$/.test(value)) {
    throw new Error('Décimale Kraken invalide')
  }
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || (parsed === 0 && /[1-9]/.test(value))) {
    throw new Error('Décimale Kraken hors limites')
  }
  return parsed
}

function parseCandle(row: unknown): Candle {
  if (!Array.isArray(row) || row.length !== 8) throw new Error('Ligne OHLC Kraken invalide')
  const [seconds, , , , , , , count] = row
  if (
    !Number.isSafeInteger(seconds) ||
    seconds <= 0 ||
    !Number.isSafeInteger(seconds * 1000) ||
    !Number.isSafeInteger(count) ||
    count < 0
  ) {
    throw new Error('Horodatage ou nombre de transactions Kraken invalide')
  }
  const open = decimal(row[1])
  const high = decimal(row[2])
  const low = decimal(row[3])
  const close = decimal(row[4])
  const vwap = decimal(row[5])
  const volume = decimal(row[6])
  if (low <= 0 || low > Math.min(open, close) || high < Math.max(open, close)) {
    throw new Error('Prix OHLC Kraken incohérents')
  }
  // Kraken represents a window with no trades by a flat candle and a zero VWAP.
  if (
    count === 0
      ? high !== low || vwap !== 0 || volume !== 0
      : volume === 0 || vwap < low || vwap > high
  ) {
    throw new Error('VWAP ou volume Kraken incohérent')
  }
  return { timestamp: seconds * 1000, open, high, low, close, volume, vwap }
}

type KrakenTradeVolumeResponse = {
  error: string[]
  result: {
    currency: string
    volume: string
    // Frais taker par paire
    fees?: Record<string, KrakenTradeVolumeFee>
    // Frais maker par paire
    fees_maker?: Record<string, KrakenTradeVolumeFee>
  }
}

type KrakenTradeVolumeFee = {
  fee: string
  minfee: string
  maxfee: string
  nextfee: string
  nextvolume: string
  tiervolume: string
}

interface AssetPairs {
  [internalName: string]: {
    altname: string
    wsname: string
    base: string
    quote: string
  }
}

interface AssetsResponse {
  error: string[]
  result: AssetPairs
}

class KrakenExchange implements Exchange {
  private supportedPairs: Pair[] = [Pair.fromString('XBT/EUR'), Pair.fromString('ETH/EUR')]
  private app: AppContext
  private client: KrakenClient

  private assetPairs?: AssetPairs

  constructor(app: AppContext) {
    this.app = app

    this.client = new KrakenClient(app.config.get('kraken.baseUrl'))
  }

  async getCandles(pair: Pair, interval: number): Promise<Candle[]> {
    if (![1, 5, 15, 30, 60, 240, 1440, 10080, 21600].includes(interval)) {
      throw new Error('Intervalle OHLC Kraken invalide')
    }
    const notifier = this.app.notifiers.get(String(this.app.config.get('plugin.notifier')))
    await notifier.send(`Récupération des bougies pour ${pair}`)
    let historicalName = pair.getHistoricalName()
    if (historicalName === undefined) {
      historicalName = await this.getPairHistoricalName(pair)
      pair.setHistoricalName(historicalName)
    }

    const result = await this.client.publicRequest<KrakenOHLCResponse>('/0/public/OHLC', {
      pair: historicalName,
      interval: interval,
    })

    if (result.error.length > 0) {
      throw new Error(`Kraken API error: ${result.error.join(', ')}`)
    }

    const rows = result.result?.[historicalName]
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error('Série OHLC Kraken absente')
    }
    // The final row is provisional even if the request crosses a closing boundary.
    return rows.slice(0, -1).map(parseCandle)
  }

  async getPairHistoricalName(pair: Pair): Promise<string> {
    const internalName = await this.getInternalNameByWsname(pair.toString())
    if (internalName) {
      return internalName
    }
    throw new Error(`No historical name defined for pair ${pair}`)
  }

  async getSupportedPairs(): Promise<Pair[]> {
    return this.supportedPairs
  }

  async isPairSupported(pair: Pair): Promise<boolean> {
    const assetPairs = await this.getAssetPairs()
    const entry = Object.entries(assetPairs).find(([, p]) => p.wsname === pair.toString())

    return entry !== undefined
  }

  async getFee(pair: Pair): Promise<number> {
    const pairHistoricalName = pair.getHistoricalName()
    if (!pairHistoricalName) {
      throw new Error(`Pas de nom historique pour la pair ${pair}`)
    }

    const response = await this.client.privateRequest<KrakenTradeVolumeResponse>(
      '/0/private/TradeVolume',
      { pair: pairHistoricalName },
    )
    if (response.error.length > 0) {
      throw new Error(response.error.join(', '))
    }

    if (response.result.fees === undefined) {
      throw new Error('Pas de frais récupéré')
    }

    const feeByPair = response.result.fees[pairHistoricalName]

    if (!feeByPair) {
      throw new Error(`Pas de frais trouvés pour la pair ${pair}`)
    }

    return parseFloat(feeByPair.fee) * 100
  }

  private async getAssetPairs(): Promise<AssetPairs> {
    if (this.assetPairs === undefined) {
      const response = await this.client.publicRequest<AssetsResponse>('/0/public/AssetPairs', {
        aclass_base: 'currency',
      })

      if (response.error.length !== 0) {
        throw new Error(response.error.join(','))
      }

      this.assetPairs = response.result
    }

    return this.assetPairs
  }

  private async getInternalNameByWsname(wsname: string): Promise<string | undefined> {
    const assetPairs = await this.getAssetPairs()
    const entry = Object.entries(assetPairs).find(([, pair]) => pair.wsname === wsname)

    return entry?.[0]
  }
}

const plugin: BasePlugin = {
  name: 'kraken',
  type: 'exchange',
  version: '1.0.0',

  setup(app) {
    console.info('Setting up Kraken exchange plugin...')
    app.exchanges.register('kraken', new KrakenExchange(app))
  },
}

export default plugin
