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
