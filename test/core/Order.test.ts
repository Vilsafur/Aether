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
    const amount = new Money(100, currency)
    const order = create(10, pair, amount)
    expect(order).toMatchObject({ id: 10, pair, amount, side })
    expect(order.toString()).toBe(`${side} USD/EUR for ${amount}`)

    const price = new Money(100, 'EUR')
    const fee = new Money(2, 'EUR')
    const trade = new Trade(24, order, price, 1, fee, 1_700_000_000_000)
    expect(trade.getSide()).toBe(side)
    expect(trade.toString()).toContain(
      `#24: ${side} USD/EUR (quantity: 1, price: ${price}, fee: ${fee})`,
    )
  })
})

it('includes the fee in the cost for a single unit bought', () => {
  const price = new Money(100, 'EUR')
  const order = Order.newOrderBuy(1, pair, price)
  const trade = new Trade(24, order, price, 1, new Money(2, 'EUR'), 1_700_000_000_000)
  expect(trade.getTotalPrice()).toBe(102)
})
