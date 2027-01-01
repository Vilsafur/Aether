import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import type { Candle } from '../../../src/contracts/Exchange.js'
import type { Store } from '../../../src/contracts/Store.js'
import { AppContext } from '../../../src/core/AppContext.js'
import { Pair } from '../../../src/core/Pair.js'
import sqlite from '../../../src/plugins/store/sqlite-store.js'

async function withStore(path: string, run: (store: Store) => Promise<void>) {
  const app = new AppContext()
  vi.spyOn(app.config, 'get').mockReturnValue(path)
  app.notifiers.register('console', { send: async () => {} })
  await sqlite.setup(app)
  try {
    await run(app.stores.get('sqlite'))
  } finally {
    await sqlite.stop?.(app)
  }
}

it('persists candle updates and reads by pair, interval and inclusive time after reopening', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'aether-sqlite-'))
  const path = join(dir, 'store.sqlite3')
  const pair = Pair.fromString('BTC/EUR')
  const other = Pair.fromString('ETH/EUR')
  const first: Candle = {
    timestamp: Date.UTC(2025, 0, 1),
    open: 100,
    high: 110,
    low: 90,
    close: 100,
    volume: 5,
    vwap: 101,
  }
  const last = { ...first, timestamp: first.timestamp + 60_000 }
  const updated = { ...last, high: 115, low: 85, close: 109, volume: 15, vwap: 104 }

  try {
    await withStore(path, async (store) => {
      expect(await store.getCandles('fake', pair, '1m')).toEqual([])
      await store.saveCandle('fake', pair, last.timestamp, '1m', last)
      await store.saveCandle('fake', pair, first.timestamp, '1m', first)
      await store.saveCandle('fake', other, first.timestamp, '1m', first)
      await store.saveCandle('fake', pair, first.timestamp, '1h', first)
      await store.saveCandle('fake', pair, last.timestamp, '1m', updated)
    })

    await withStore(path, async (store) => {
      expect(await store.getCandles('fake', pair, '1m')).toMatchObject([first, updated])
      expect(await store.getCandles('fake', pair, '1m', new Date(last.timestamp))).toMatchObject([
        updated,
      ])
      expect(await store.getCandles('fake', pair, '1m', new Date(last.timestamp + 1))).toEqual([])
      expect(await store.getCandles('fake', other, '1m')).toMatchObject([first])
      expect(await store.getCandles('fake', pair, '1h')).toMatchObject([first])
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
