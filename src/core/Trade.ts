import { Money } from './Money.js'
import type { Order, Side } from './Order.js'

export class Trade {
  readonly debit: Money
  readonly credit: Money

  constructor(
    readonly tradeID: number,
    readonly order: Order,
    readonly price: Money,
    readonly quantity: Money,
    readonly fee: Money,
    readonly date: number,
  ) {
    const base = order.pair.getFirstCurrency()
    const quote = order.pair.getSecondCurrency()
    if (quantity.getCurrency() !== base || !quantity.isPositive()) {
      throw new Error(`La quantité doit être positive et exprimée en ${base}`)
    }
    if (price.getCurrency() !== quote || !price.isPositive()) {
      throw new Error(`Le prix doit être positif et exprimé en ${quote}`)
    }
    if (fee.getAtomic() < 0) throw new Error('Frais négatifs')

    // Price is expressed per whole base unit. Never round a fractional quote atom.
    const numerator = BigInt(price.getAtomic()) * BigInt(quantity.getAtomic())
    const denominator = BigInt(quantity.getAtomicUnitFactor())
    if (numerator % denominator !== 0n) {
      throw new Error('Montant brut non représentable en unités atomiques')
    }
    const gross = Money.fromAtomic(
      Number(numerator / denominator),
      quote,
      price.getAtomicUnitFactor(),
    )
    const buy = order.side === 'buy'
    const net = buy ? gross.add(fee) : gross.subtract(fee)
    if (!net.isPositive()) throw new Error('Produit net de vente non positif')
    this.debit = buy ? net : quantity
    this.credit = buy ? quantity : net
    if (this.debit.greaterThan(order.amount)) {
      throw new Error('Débit supérieur au montant de l’ordre')
    }
    Object.freeze(this)
  }

  getSide(): Side {
    return this.order.side
  }

  /** Net quote atoms, including fees. */
  getTotalPrice(): number {
    return (this.order.side === 'buy' ? this.debit : this.credit).getAtomic()
  }

  toString(): string {
    return `#${this.tradeID}: ${this.order.side} ${this.order.pair.toString()} (quantity: ${this.quantity}, price: ${this.price.toString()}, fee: ${this.fee.toString()})`
  }
}
