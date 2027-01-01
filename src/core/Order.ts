import type { Money } from './Money.js'
import type { Pair } from './Pair.js'

export type Side = 'buy' | 'sell'

export class Order {
  constructor(
    readonly id: number,
    readonly pair: Pair,
    readonly side: Side,
    readonly amount: Money,
  ) {
    const base = pair.getFirstCurrency()
    const quote = pair.getSecondCurrency()
    if (side !== 'buy' && side !== 'sell') throw new Error('Sens d’ordre invalide')
    if (base === quote || !base || !quote || /[\s/]/.test(base + quote)) {
      throw new Error('Paire invalide')
    }
    const expected = side === 'buy' ? quote : base
    if (amount.getCurrency() !== expected) {
      throw new Error(`Montant attendu en ${expected}`)
    }
    if (!amount.isPositive()) throw new Error('La quantité doit être strictement positive')
    Object.freeze(this)
  }

  static newOrderBuy(id: number, pair: Pair, amount: Money): Order {
    return new Order(id, pair, 'buy', amount)
  }

  static newOrderSell(id: number, pair: Pair, amount: Money): Order {
    return new Order(id, pair, 'sell', amount)
  }

  toString(): string {
    return `${this.side} ${this.pair.toString()} for ${this.amount.toString()}`
  }
}
