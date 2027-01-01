import { describe, expect, it } from 'vitest'
import { Money } from '../../src/core/Money.js'
import { Order } from '../../src/core/Order.js'
import { Pair } from '../../src/core/Pair.js'
import { Portfolio } from '../../src/core/Portfolio.js'
import { Trade } from '../../src/core/Trade.js'

describe('Portfolio balances', () => {
  it.each([
    'canBuy',
    'canSell',
  ] as const)('checks available funds by currency with %s', (method) => {
    const portfolio = new Portfolio({})
    const balance = new Money(100, 'EUR')
    expect(portfolio[method](balance)).toBe(false)
    portfolio.addMoney(balance)
    expect(portfolio[method](new Money(99, 'EUR'))).toBe(true)
    expect(portfolio[method](balance)).toBe(true)
    expect(portfolio[method](new Money(101, 'EUR'))).toBe(false)
    expect(portfolio[method](new Money(1, 'USD'))).toBe(false)
  })

  it('rejects an incompatible deposit without changing the existing balance', () => {
    const balance = new Money(100, 'EUR')
    const portfolio = new Portfolio({ EUR: balance })
    expect(() => portfolio.addMoney(new Money(10, 'EUR', 1000))).toThrow(/factor/)
    expect(portfolio.getMoneyByCurrency('EUR')).toEqual(balance)
  })
})

describe.each([
  { side: 'buy', create: Order.newOrderBuy, spent: 'EUR', received: 'USD' },
  { side: 'sell', create: Order.newOrderSell, spent: 'USD', received: 'EUR' },
])('Portfolio $side execution at parity', ({ create, spent, received }) => {
  const order = create(1, Pair.fromString('USD/EUR'), new Money(100, spent))
  const trade = new Trade(
    2,
    order,
    new Money(100, 'EUR'),
    new Money(100, 'USD'),
    new Money(0, 'EUR'),
    1_700_000_000_000,
  )

  it.each([undefined, 0, 99])('rejects insufficient funds (%s) before crediting', (amount) => {
    const balance = amount === undefined ? undefined : new Money(amount, spent)
    const portfolio = new Portfolio(balance ? { [spent]: balance } : {})
    expect(() => portfolio.applyTrade(trade)).toThrow(new RegExp(spent))
    expect(portfolio.getMoneyByCurrency(spent)).toEqual(balance)
    expect(portfolio.getMoneyByCurrency(received)).toBeUndefined()
  })

  it('creates a balance for the newly received currency', () => {
    const portfolio = new Portfolio({ [spent]: new Money(100, spent) })
    portfolio.applyTrade(trade)
    expect(portfolio.getMoneyByCurrency(received)).toEqual(new Money(100, received))
  })

  it('rejects an overflowing credit without changing either balance', () => {
    const initial = new Money(100, spent)
    const full = new Money(Number.MAX_SAFE_INTEGER, received)
    const portfolio = new Portfolio({ [spent]: initial, [received]: full })
    expect(() => portfolio.applyTrade(trade)).toThrow(/safe integer/)
    expect(portfolio.getMoneyByCurrency(spent)).toEqual(initial)
    expect(portfolio.getMoneyByCurrency(received)).toEqual(full)
  })
})

const usd = (n: number) => new Money(n, 'USD', 1000)
const eur = (n: number) => new Money(n, 'EUR')
const pair = Pair.fromString('USD/EUR')
const buy = new Trade(1, Order.newOrderBuy(1, pair, eur(3000)), eur(2000), usd(1250), eur(3), 1)
const sell = new Trade(2, Order.newOrderSell(2, pair, usd(2000)), eur(2000), usd(1250), eur(3), 2)

function snapshot(portfolio: Portfolio) {
  return ['USD', 'EUR', 'GBP'].map((code) => portfolio.getMoneyByCurrency(code))
}

it('owns balances and accumulates deposits without altering the input', () => {
  const initial = { EUR: eur(20) }
  const portfolio = new Portfolio(initial)
  portfolio.addMoney(eur(30))
  expect(initial.EUR).toEqual(eur(20))
  initial.EUR = eur(1)
  expect(portfolio.getMoneyByCurrency('EUR')).toEqual(eur(50))
  expect(() => portfolio.addMoney(eur(-1))).toThrow(/négatif/)
  expect(portfolio.getMoneyByCurrency('EUR')).toEqual(eur(50))
  expect(portfolio.canBuy(eur(-1))).toBe(false)
  expect(portfolio.canSell(eur(0))).toBe(false)
  expect(() => new Portfolio({ USD: eur(3) })).toThrow(/initial/)
  expect(() => new Portfolio({ EUR: eur(-1) })).toThrow(/initial/)
})

it('debits only the execution including fees, then credits the sale net of fees', () => {
  const portfolio = new Portfolio({ EUR: eur(3000), USD: usd(250) })
  portfolio.applyBuyTrade(buy)
  expect(snapshot(portfolio)).toEqual([usd(1500), eur(497), undefined])
  portfolio.applySellTrade(sell)
  expect(snapshot(portfolio)).toEqual([usd(250), eur(2994), undefined])
})

it('keeps the original base and quote scales when creating balances', () => {
  const buyer = new Portfolio({ EUR: eur(2503) })
  buyer.applyTrade(buy)
  expect(snapshot(buyer)).toEqual([usd(1250), eur(0), undefined])
  const seller = new Portfolio({ USD: usd(1250) })
  seller.applyTrade(sell)
  expect(snapshot(seller)).toEqual([usd(0), eur(2497), undefined])
})

it.each([
  { trade: buy, USD: usd(1), EUR: eur(2502) },
  { trade: sell, USD: usd(1249), EUR: eur(2) },
  { trade: buy, USD: new Money(1, 'USD'), EUR: eur(2503) },
  { trade: sell, USD: usd(1250), EUR: new Money(0, 'EUR', 1000) },
  { trade: buy, USD: usd(1), EUR: new Money(3000, 'EUR', 1000) },
  { trade: sell, USD: new Money(2000, 'USD'), EUR: eur(2) },
])('leaves all balances untouched on a fee shortfall or scale mismatch ($trade.tradeID)', ({
  trade,
  USD,
  EUR,
}) => {
  const portfolio = new Portfolio({ USD, EUR, GBP: new Money(4, 'GBP') })
  const before = snapshot(portfolio)
  expect(() => portfolio.applyTrade(trade)).toThrow(/insuffisant|factor/)
  expect(snapshot(portfolio)).toEqual(before)
})

it('rejects reversed sides and unvalidated executions before mutation', () => {
  const portfolio = new Portfolio({ USD: usd(3000), EUR: eur(3000) })
  const before = snapshot(portfolio)
  expect(() => portfolio.applySellTrade(buy)).toThrow(/Vente/)
  expect(() => portfolio.applyBuyTrade(sell)).toThrow(/Achat/)
  expect(() => portfolio.applyTrade({ ...sell } as Trade)).toThrow(/invalide/)
  expect(snapshot(portfolio)).toEqual(before)
})
