import { describe, expect, it } from 'vitest'
import { Money } from '../../src/core/Money.js'
import { Order } from '../../src/core/Order.js'
import { Pair } from '../../src/core/Pair.js'
import { Trade } from '../../src/core/Trade.js'

const pair = Pair.fromString('USD/EUR')

describe.each([
  { side: 'buy', create: Order.newOrderBuy, currency: 'EUR' },
  { side: 'sell', create: Order.newOrderSell, currency: 'USD' },
])('$side orders', ({ side, create, currency }) => {
  it.each([0, -1])('rejects a non-positive amount of %i atomic units', (amount) => {
    expect(() => create(10, pair, new Money(amount, currency))).toThrow(/quantité/)
  })

  it('retains the order details and direction on the execution', () => {
    const amount = new Money(102, currency)
    const order = create(10, pair, amount)
    expect(order).toMatchObject({ id: 10, pair, amount, side })
    expect(order.toString()).toBe(`${side} USD/EUR for ${amount}`)

    const price = new Money(100, 'EUR')
    const fee = new Money(2, 'EUR')
    const quantity = new Money(100, 'USD')
    const trade = new Trade(24, order, price, quantity, fee, 1_700_000_000_000)
    expect(trade.getSide()).toBe(side)
    expect(trade.toString()).toContain(
      `#24: ${side} USD/EUR (quantity: ${quantity}, price: ${price}, fee: ${fee})`,
    )
  })
})

it('includes the fee in the cost for a single unit bought', () => {
  const price = new Money(100, 'EUR')
  const order = Order.newOrderBuy(1, pair, new Money(102, 'EUR'))
  const trade = new Trade(
    24,
    order,
    price,
    new Money(100, 'USD'),
    new Money(2, 'EUR'),
    1_700_000_000_000,
  )
  expect(trade.getTotalPrice()).toBe(102)
})

it('rejects invalid pair, side and amount even via the public constructor', () => {
  const usd = new Money(1, 'USD')
  for (const invalid of ['USD/USD', 'USD/ EUR']) {
    expect(() => Order.newOrderSell(1, Pair.fromString(invalid), usd)).toThrow(/Paire/)
  }
  expect(() => new Order(1, pair, 'unsupported' as 'sell', usd)).toThrow(/Sens/)
  expect(() => new Order(1, pair, 'buy', usd)).toThrow(/EUR/)
  expect(() => Order.newOrderSell(1, pair, new Money(1, 'EUR'))).toThrow(/USD/)
})

const quote = (n: number) => new Money(n, 'EUR')
const base = (n: number) => new Money(n, 'USD', 1000)
const buy = Order.newOrderBuy(1, pair, quote(3000))
const sell = Order.newOrderSell(2, pair, base(1500))

it.each([
  { order: buy, qty: 125, net: 253 },
  { order: buy, qty: 1250, net: 2503 },
  { order: sell, qty: 125, net: 247 },
  { order: sell, qty: 1250, net: 2497 },
])('settles $qty base atoms for $net net quote atoms', ({ order, qty, net }) => {
  const trade = new Trade(10, order, quote(2000), base(qty), quote(3), 1)
  expect(trade.getTotalPrice()).toBe(net)
  expect(trade.debit).toEqual(order.side === 'buy' ? quote(net) : base(qty))
  expect(trade.credit).toEqual(order.side === 'sell' ? quote(net) : base(qty))
})

it('rejects inconsistent units, nonpositive quantities and invalid fees at construction', () => {
  for (const qty of [base(0), base(-1), quote(1)]) {
    expect(() => new Trade(1, buy, quote(1000), qty, quote(0), 1)).toThrow(/quantité/)
  }
  for (const price of [quote(0), quote(-1), base(100)]) {
    expect(() => new Trade(1, buy, price, base(1), quote(0), 1)).toThrow(/prix/)
  }
  for (const fee of [quote(-1), base(1), new Money(0, 'EUR', 1000)]) {
    expect(() => new Trade(1, buy, quote(1000), base(1), fee, 1)).toThrow()
  }
  expect(() => new Trade(1, sell, quote(1000), base(1), quote(1), 1)).toThrow(/net/)
  expect(() => new Trade(1, sell, quote(1000), new Money(1, 'USD'), quote(0), 1)).toThrow(/factor/)
})

it('rejects overspending, inexact gross amounts and overflow', () => {
  expect(() => new Trade(1, buy, quote(3000), base(1000), quote(1), 1)).toThrow(/Débit/)
  expect(() => new Trade(1, sell, quote(1000), base(1501), quote(0), 1)).toThrow(/Débit/)
  expect(() => new Trade(1, buy, quote(999), base(1), quote(0), 1)).toThrow(/atomiques/)
  const max = quote(Number.MAX_SAFE_INTEGER)
  const large = Order.newOrderBuy(1, pair, max)
  const exact = new Trade(1, large, max, base(1000), quote(0), 1)
  expect(exact.getTotalPrice()).toBe(Number.MAX_SAFE_INTEGER)
  expect(() => new Trade(1, large, max, base(2000), quote(0), 1)).toThrow(/safe integer/)
  expect(() => new Trade(1, large, max, base(1000), quote(1), 1)).toThrow(/safe integer/)
})
