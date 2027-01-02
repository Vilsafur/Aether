import type { BasePlugin } from '../../contracts/BasePlugin.js'
import { Pair } from '../../core/Pair.js'
import { collectDecisionWindows, validateAsOf } from '../../utils/candles.js'
import { sleep } from '../../utils/time.js'

const plugin: BasePlugin = {
  name: 'bot-command',
  type: 'scheduler',
  version: '1.0.0',

  setup(app) {
    app.commands.register('bot', {
      name: 'bot <pair>',
      description: 'Lance le bot',

      options: [],

      async run(context) {
        if (!context.args.values[0]) {
          throw new Error('Le couple de devises est obligatoire.')
        }

        const pair = Pair.fromString(context.args.values[0] ?? '')

        const exchangeName = String(app.config.get('plugin.exchange'))
        const strategyName = String(app.config.get('plugin.strategy'))
        const notifierName = String(app.config.get('plugin.notifier'))
        const storeName = String(app.config.get('plugin.store'))

        const exchange = app.exchanges.get(exchangeName)
        const store = app.stores.get(storeName)
        const strategy = app.strategies.get(strategyName)
        const notifier = app.notifiers.get(notifierName)

        const { signal } = app
        if (signal.aborted) return
        try {
          if (!(await exchange.isPairSupported(pair))) {
            throw new Error(
              `Le couple de devises ${pair} n'est pas supporté par l'exchange ${exchangeName}.`,
            )
          }

          while (!signal.aborted) {
            const asOf = validateAsOf(app.now())
            const ready = await collectDecisionWindows(
              exchange,
              notifier,
              store,
              pair,
              exchangeName,
              asOf,
              signal,
            )
            if (signal.aborted) return
            if (ready) {
              const decision = await strategy.analyze({
                pair,
                asOf,
                exchange: exchangeName,
                store: storeName,
              })
              if (signal.aborted) return

              await notifier.send(
                `Décision pour ${pair} : ${decision.action.toUpperCase()} - ${decision.reason}`,
              )
            }
            if (signal.aborted) return
            const diff = 3600000 - (app.now() - asOf)

            await notifier.send(`Attente de ${diff / 1000}s avant la prochaine exécution`)

            await sleep(diff, signal)
          }
        } catch (error) {
          if (signal.aborted && error === signal.reason) return
          throw error
        }
      },
    })
  },
}

export default plugin
