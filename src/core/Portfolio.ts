import type { Money } from './Money.js'
import { Trade } from './Trade.js'

export class Portfolio {
  private readonly balances = new Map<string, Money>()

  constructor(initial: Record<string, Money>) {
    for (const [currency, balance] of Object.entries(initial)) {
      if (currency !== balance.getCurrency() || balance.getAtomic() < 0) {
        throw new Error(`Solde initial invalide en ${currency}`)
      }
      this.balances.set(currency, balance)
    }
  }

  getMoneyByCurrency(currency: string): Money | undefined {
    return this.balances.get(currency)
  }

  addMoney(newMoney: Money): void {
    if (newMoney.getAtomic() < 0) throw new Error('Dépôt négatif')
    const currency = newMoney.getCurrency()
    const current = this.balances.get(currency)
    this.balances.set(currency, current ? current.add(newMoney) : newMoney)
  }

  private canSpend(amount: Money): boolean {
    const balance = this.balances.get(amount.getCurrency())
    return amount.isPositive() && balance !== undefined && !balance.lessThan(amount)
  }

  canBuy(amount: Money): boolean {
    return this.canSpend(amount)
  }

  canSell(amount: Money): boolean {
    return this.canSpend(amount)
  }

  applyTrade(trade: Trade): void {
    if (!(trade instanceof Trade)) throw new Error('Transaction invalide')
    const { debit, credit } = trade
    const spent = debit.getCurrency()
    const received = credit.getCurrency()
    const available = this.balances.get(spent)
    if (!available || available.lessThan(debit)) {
      throw new Error(`Solde insuffisant en ${spent}`)
    }

    // Prepare both amounts before any write, including credit scale and overflow checks.
    const remaining = available.subtract(debit)
    const current = this.balances.get(received)
    const updated = current ? current.add(credit) : credit
    this.balances.set(spent, remaining)
    this.balances.set(received, updated)
  }

  applyBuyTrade(trade: Trade): void {
    if (trade.order.side !== 'buy') throw new Error('Achat attendu')
    this.applyTrade(trade)
  }

  applySellTrade(trade: Trade): void {
    if (trade.order.side !== 'sell') throw new Error('Vente attendue')
    this.applyTrade(trade)
  }
}
