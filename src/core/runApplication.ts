import type { EventEmitter } from 'node:events'
import { CommanderError } from 'commander'
import type { BasePlugin } from '../contracts/BasePlugin.js'
import type { AppContext } from './AppContext.js'
import { Cli } from './Cli.js'
import type { PluginManager } from './PluginManager.js'

export async function runApplication(
  app: AppContext,
  manager: PluginManager,
  plugins: BasePlugin[],
  argv: string[],
  signals: EventEmitter = process,
): Promise<number> {
  let exitCode = 0
  const stop = (code: number) => {
    if (app.signal.aborted) return
    exitCode = code
    app.shutdown.abort()
  }
  const interrupt = () => stop(130)
  const terminate = () => stop(143)
  signals.on('SIGINT', interrupt)
  signals.on('SIGTERM', terminate)

  const failures: unknown[] = []
  try {
    for (const plugin of plugins) {
      if (app.signal.aborted) break
      await manager.load(plugin)
    }
    await manager.startAll()
    if (!app.signal.aborted) {
      const cli = new Cli(app, {
        name: app.config.get('app.name'),
        version: app.config.get('app.version'),
        description: app.config.get('app.description'),
      })
      cli.configure()
      try {
        await cli.run(argv)
      } catch (error) {
        // Commander has already printed help, version or the argument error.
        if (!(error instanceof CommanderError)) throw error
        if (!app.signal.aborted) exitCode = error.exitCode
      }
    }
  } catch (error) {
    failures.push(error)
  } finally {
    try {
      await manager.stopAll()
    } catch (error) {
      failures.push(error)
    } finally {
      signals.off('SIGINT', interrupt)
      signals.off('SIGTERM', terminate)
    }
  }

  // Keep the first signal's exit status even if a plugin fails while unwinding.
  if (app.signal.aborted && exitCode !== 0) {
    for (const failure of failures) console.error(failure)
    return exitCode
  }
  if (failures.length === 1) throw failures[0]
  if (failures.length > 1) throw new AggregateError(failures, 'Erreurs d’exécution et d’arrêt')
  return exitCode
}
