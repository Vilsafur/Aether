import type { BasePlugin } from '../../contracts/BasePlugin.js'
import { Pair } from '../../core/Pair.js'

const plugin: BasePlugin = {
  name: 'retrieve-fees-command',
  type: 'scheduler',
  version: '1.0.0',

  setup(app) {
    app.commands.register('retrieve-fees', {
      name: 'retrieve-fees <pair>',
      description: 'Récupère les frais pour un couple de devises donné',

      options: [
        {
          flags: '--role <role>',
          description: 'Rôle de liquidité (maker ou taker)',
          defaultValue: 'taker',
        },
        {
          flags: '-e, --exchange <name>',
          description: 'Exchange à utiliser',
          defaultValue: app.config.get('plugin.exchange'),
        },
        {
          flags: '-n, --notifier <name>',
          description: 'Notifier à utiliser',
          defaultValue: app.config.get('plugin.notifier'),
        },
      ],

      async run(context) {
        if (!context.args.values[0]) {
          throw new Error('Le couple de devises est obligatoire.')
        }

        const pair = Pair.fromString(context.args.values[0] ?? '')

        if (!pair) {
          throw new Error('Le couple de devises est obligatoire.')
        }

        const role = context.options.role ?? 'taker'
        if (role !== 'maker' && role !== 'taker') throw new Error('Rôle de frais invalide')

        const exchangeName = String(context.options.exchange ?? app.config.get('plugin.exchange'))
        const notifierName = String(context.options.notifier ?? app.config.get('plugin.notifier'))

        const exchange = app.exchanges.get(exchangeName)
        const notifier = app.notifiers.get(notifierName)

        if (!(await exchange.isPairSupported(pair))) {
          throw new Error(
            `Le couple de devises ${pair} n'est pas supporté par l'exchange ${exchangeName}.`,
          )
        }

        pair.setHistoricalName(await exchange.getPairHistoricalName(pair))

        const fee =
          role === 'maker' ? await exchange.getFee(pair, role) : await exchange.getFee(pair)
        if (!Number.isFinite(fee) || Math.abs(fee) > 1 || (role === 'taker' && fee < 0)) {
          throw new Error('Coefficient de frais invalide')
        }
        const percent = new Intl.NumberFormat('fr-FR', {
          style: 'percent',
          minimumFractionDigits: 2,
          maximumFractionDigits: 20,
        }).format(fee)
        await notifier.send(`Frais ${role} pour ${pair} sur ${exchangeName} : ${percent}`)
      },
    })
  },
}

export default plugin
