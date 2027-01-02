import { describe, expect, it } from 'vitest'
import { Money } from '../../src/core/Money.js'
import { Order } from '../../src/core/Order.js'
import {
  type OrderEvent,
  OrderLifecycle,
  type OrderState,
} from '../../src/core/orders/OrderLifecycle.js'
import { Pair } from '../../src/core/Pair.js'
import { Trade } from '../../src/core/Trade.js'

const pair = Pair.fromString('USD/EUR')
const base = (value: number) => new Money(value, 'USD', 1000)
const quote = (value: number) => new Money(value, 'EUR')
const buy = Order.newOrderBuy(1, pair, quote(202))
const sell = Order.newOrderSell(2, pair, base(200))
function execution(order: Order, id: number, quantity = 100, fee = 1): Trade {
  return new Trade(id, order, quote(1000), base(quantity), quote(fee), 123456789)
}

function at(state: OrderState, order = buy): OrderLifecycle {
  const life = new OrderLifecycle(order)
  const orderId = order.id
  if (state === 'CREATED') return life
  if (state === 'REJECTED') {
    life.apply({ orderId, type: 'REJECTED' })
    return life
  }
  life.apply({ orderId, type: 'RESERVED' })
  if (state === 'RESERVED') return life
  life.apply({ orderId, type: 'SUBMITTED' })
  if (state === 'FILLED' || state === 'PARTIALLY_FILLED') {
    life.apply({
      orderId,
      type: state,
      trade: execution(order, 10, state === 'FILLED' ? 200 : 100),
    })
  } else if (state !== 'SUBMITTED') life.apply({ orderId, type: state })
  return life
}

function rejects(life: OrderLifecycle, event: OrderEvent) {
  const { state, totals, executions } = life
  expect(() => life.apply(event)).toThrow()
  expect(life.state).toBe(state)
  expect(life.totals).toBe(totals)
  expect(life.executions).toEqual(executions)
}

const trade = execution(buy, 11)
const events = [
  { orderId: 1, type: 'RESERVED' },
  { orderId: 1, type: 'SUBMITTED' },
  { orderId: 1, type: 'PARTIALLY_FILLED', trade: execution(buy, 11, 50) },
  { orderId: 1, type: 'FILLED', trade },
  { orderId: 1, type: 'CANCELLED' },
  { orderId: 1, type: 'REJECTED' },
  { orderId: 1, type: 'UNCERTAIN' },
  { orderId: 1, type: 'RECONCILED', outcome: { type: 'CANCELLED' } },
] as const satisfies readonly OrderEvent[]

// Columns follow the event order above. Null means refusal without mutation.
const matrix = {
  CREATED: ['RESERVED', null, null, null, null, 'REJECTED', null, null],
  RESERVED: [null, 'SUBMITTED', null, null, 'CANCELLED', null, null, null],
  SUBMITTED: [null, null, 'PARTIALLY_FILLED', 'FILLED', 'CANCELLED', 'REJECTED', 'UNCERTAIN', null],
  PARTIALLY_FILLED: [
    null,
    null,
    'PARTIALLY_FILLED',
    'FILLED',
    'CANCELLED',
    null,
    'UNCERTAIN',
    null,
  ],
  UNCERTAIN: [null, null, null, null, null, null, null, 'CANCELLED'],
  FILLED: [null, null, null, null, null, null, null, null],
  CANCELLED: [null, null, null, null, null, null, null, null],
  REJECTED: [null, null, null, null, null, null, null, null],
} as const satisfies Record<OrderState, readonly (OrderState | null)[]>

for (const state of Object.keys(matrix) as OrderState[]) {
  describe(state, () => {
    for (const [index, event] of events.entries()) {
      it(`handles ${event.type}`, () => {
        const life = at(state)
        expect(life.state).toBe(state)
        const target = matrix[state][index]
        if (target === null) return rejects(life, event)
        life.apply(event)
        expect(life.state).toBe(target)
      })
    }
  })
}

it.each([buy, sell])('accumulates exact debits, credits and fees for $side', (order) => {
  const life = at('PARTIALLY_FILLED', order)
  life.apply({ orderId: order.id, type: 'FILLED', trade: execution(order, 11) })
  expect(life.state).toBe('FILLED')
  expect(life.executions.map((t) => t.tradeID)).toEqual([10, 11])
  expect(life.totals).toEqual(
    order === buy
      ? { debit: quote(202), credit: base(200), fees: quote(2) }
      : { debit: base(200), credit: quote(198), fees: quote(2) },
  )
  expect(Object.isFrozen(life.totals)).toBe(true)
})

it.each([
  buy,
  sell,
])('enforces cumulative limits and does not lose partial fills on cancellation for $side', (order) => {
  const life = at('PARTIALLY_FILLED', order)
  const orderId = order.id
  const previous = life.totals
  rejects(life, { orderId, type: 'PARTIALLY_FILLED', trade: execution(order, 11) })
  rejects(life, { orderId, type: 'FILLED', trade: execution(order, 11, 101) })
  life.apply({ orderId, type: 'CANCELLED' })
  expect(life.executions).toEqual([execution(order, 10)])
  expect(life.totals).toBe(previous)
})

it('counts fees against the buy budget but accepts a confirmed cheaper final fill', () => {
  const life = at('PARTIALLY_FILLED')
  rejects(life, { orderId: 1, type: 'FILLED', trade: execution(buy, 11, 100, 2) })
  life.apply({ orderId: 1, type: 'FILLED', trade: execution(buy, 11, 90) })
  expect(life.totals?.debit).toEqual(quote(192))
})

it('cannot report an incomplete sale as filled', () => {
  rejects(at('SUBMITTED', sell), { orderId: 2, type: 'FILLED', trade: execution(sell, 11) })
})

it('accepts a rejection confirmed before any execution', () => {
  const life = at('UNCERTAIN')
  life.apply({ orderId: 1, type: 'RECONCILED', outcome: { type: 'REJECTED' } })
  expect(life.state).toBe('REJECTED')
  expect(life.totals).toBeUndefined()
})

it('requires reconciliation and preserves previous fills even under contradictory reports', () => {
  const life = at('UNCERTAIN')
  life.apply({
    orderId: 1,
    type: 'RECONCILED',
    outcome: { type: 'PARTIALLY_FILLED', trade: execution(buy, 10) },
  })
  expect(life.state).toBe('PARTIALLY_FILLED')
  life.apply({ orderId: 1, type: 'UNCERTAIN' })
  rejects(life, { orderId: 1, type: 'RECONCILED', outcome: { type: 'REJECTED' } })
  rejects(life, {
    orderId: 1,
    type: 'RECONCILED',
    outcome: { type: 'FILLED', trade: execution(buy, 10) },
  })
  life.apply({ orderId: 1, type: 'RECONCILED', outcome: { type: 'FILLED', trade } })
  expect(life.state).toBe('FILLED')
  expect(life.totals?.debit).toEqual(buy.amount)
})

it('refuses unknown or malformed events', () => {
  for (const type of ['UNKNOWN', 'CREATED', 'toString']) {
    rejects(at('SUBMITTED'), { orderId: 1, type } as OrderEvent)
  }
  for (const type of ['UNKNOWN', 'SUBMITTED', 'FILLED']) {
    rejects(at('UNCERTAIN'), { orderId: 1, type: 'RECONCILED', outcome: { type } } as OrderEvent)
  }
})

it.each([-1, 1.5, NaN, Number.MAX_SAFE_INTEGER + 1])('invalid identifier %s', (id) => {
  expect(() => new OrderLifecycle(Order.newOrderBuy(id, pair, quote(202)))).toThrow()
  rejects(at('SUBMITTED'), { orderId: 1, type: 'FILLED', trade: execution(buy, id) })
})

it('matches immutable order terms rather than object identity', () => {
  const life = at('SUBMITTED')
  rejects(life, { orderId: 2, type: 'CANCELLED' })
  const foreign = [
    execution(Order.newOrderBuy(3, pair, quote(202)), 11),
    execution(Order.newOrderBuy(1, pair, quote(203)), 11),
    execution(Order.newOrderSell(1, pair, base(200)), 11),
    new Trade(
      11,
      Order.newOrderBuy(1, Pair.fromString('BTC/EUR'), quote(202)),
      quote(1000),
      new Money(1, 'BTC'),
      quote(1),
      100,
    ),
    { ...trade } as Trade,
  ]
  for (const other of foreign) rejects(life, { orderId: 1, type: 'FILLED', trade: other })
  life.apply({
    orderId: 1,
    type: 'FILLED',
    trade: execution(Order.newOrderBuy(1, Pair.fromString('USD/EUR'), quote(202)), 11),
  })
  expect(life.state).toBe('FILLED')
})

it('rejects duplicate IDs regardless of content and mismatched scales without changing the order', () => {
  const life = at('PARTIALLY_FILLED')
  for (const other of [
    execution(buy, 10),
    execution(buy, 10, 50),
    new Trade(11, buy, quote(1000), new Money(1, 'USD'), quote(1), 1),
  ]) {
    rejects(life, { orderId: 1, type: 'FILLED', trade: other })
  }
})

it('rejects overflowing aggregate credits even when individual executions are valid', () => {
  const order = Order.newOrderSell(1, pair, base(2000))
  const life = at('SUBMITTED', order)
  const huge = (id: number) =>
    new Trade(id, order, quote(Number.MAX_SAFE_INTEGER), base(1000), quote(0), 1)
  life.apply({ orderId: 1, type: 'PARTIALLY_FILLED', trade: huge(1) })
  rejects(life, { orderId: 1, type: 'FILLED', trade: huge(2) })
})
