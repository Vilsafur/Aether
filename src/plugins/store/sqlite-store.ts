import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import Database, { type Database as DatabaseType } from 'better-sqlite3'
import type { BasePlugin } from '../../contracts/BasePlugin.js'
import type { Candle, Interval } from '../../contracts/Exchange.js'
import type { Notifier } from '../../contracts/Notifier.js'
import type { Store } from '../../contracts/Store.js'
import type { Pair } from '../../core/Pair.js'

interface CandleRow {
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume: number
  vwap: number
}

class SQLiteStore implements Store {
  private readonly db: DatabaseType

  constructor(
    dbPath: string,
    private readonly notifier: Notifier,
  ) {
    mkdirSync(dirname(dbPath), { recursive: true })
    this.db = new Database(dbPath)

    this.db.pragma('journal_mode = WAL')
    this.db.pragma('foreign_keys = ON')

    this.runMigrations()
  }

  private runMigrations(): void {
    this.notifier.send('Création de la table des migrations')
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS _migrations (
        name TEXT PRIMARY KEY,
        executed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `)

    const migrationsDir = join(import.meta.dirname, 'sqliteMigrations')

    const migrationFiles = readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort()

    const hasMigration = this.db.prepare(`
      SELECT 1 FROM _migrations WHERE name = ?
    `)

    const insertMigration = this.db.prepare(`
      INSERT INTO _migrations (name) VALUES (?)
    `)

    const transaction = this.db.transaction(() => {
      for (const file of migrationFiles) {
        const alreadyApplied = hasMigration.get(file)

        if (alreadyApplied) {
          continue
        }

        this.notifier.send(`Migration: ${file}`)
        const sql = readFileSync(join(migrationsDir, file), 'utf8')

        this.db.exec(sql)
        insertMigration.run(file)
      }
    })

    transaction()
  }

  close(): void {
    this.db.close()
  }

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
    const stmt = this.db.prepare(`
INSERT INTO candles (
    exchange,
    pair,
    interval,
    timestamp,
    open,
    high,
    low,
    close,
    volume,
    vwap
)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)

ON CONFLICT(exchange, pair, interval, timestamp)
DO UPDATE SET
    open   = excluded.open,
    high   = excluded.high,
    low    = excluded.low,
    close  = excluded.close,
    volume = excluded.volume,
    vwap   = excluded.vwap;
`)
    stmt.run(
      exchange,
      pair.toString(),
      interval,
      timestamp,
      candle.open,
      candle.high,
      candle.low,
      candle.close,
      candle.volume,
      candle.vwap,
    )
  }

  async getCandles(
    exchange: string,
    pair: Pair,
    interval: Interval,
    since?: Date,
    until?: Date,
  ): Promise<Candle[]> {
    let query = `
      SELECT *
      FROM candles
      WHERE exchange = ? AND pair = ?
      AND interval = ?
    `

    const params: unknown[] = [exchange, pair.toString(), interval]

    if (since !== undefined) {
      query += ` AND timestamp >= ?`
      params.push(since.getTime())
    }

    if (until !== undefined) {
      query += ` AND timestamp < ?`
      params.push(until.getTime())
    }

    query += ` ORDER BY timestamp ASC`

    const candleRows = this.db.prepare(query).all(...params) as CandleRow[]

    return candleRows.map((row) => ({
      timestamp: row.timestamp,
      open: row.open,
      high: row.high,
      low: row.low,
      close: row.close,
      volume: row.volume,
      vwap: row.vwap,
    }))
  }
}

const plugin: BasePlugin = {
  name: 'sqlite',
  type: 'store',
  version: '1.0.0',

  setup(app) {
    const dbPath = app.config.get('sqlite.path')
    const notifier = app.notifiers.get('console')
    notifier.send(`Ouverture de la base de données : ${dbPath}`)
    app.stores.register('sqlite', new SQLiteStore(dbPath, notifier))
  },

  stop(app) {
    const store = app.stores.get('sqlite') as SQLiteStore
    const notifier = app.notifiers.get('console')
    notifier.send('Fermeture de la base de données SQLite...')
    store.close()
  },
}

export default plugin
