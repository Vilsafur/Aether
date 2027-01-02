import type { Money } from '../Money.js'
import { Order } from '../Order.js'
import { Trade } from '../Trade.js'

export type OrderState =
  | 'CREATED'
  | 'RESERVED'
  | 'SUBMITTED'
  | 'PARTIALLY_FILLED'
  | 'FILLED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'UNCERTAIN'

type Outcome =
  | { type: 'CANCELLED' | 'REJECTED' }
  | { type: 'PARTIALLY_FILLED' | 'FILLED'; trade: Trade }

export type OrderEvent = { orderId: number } & (
  | { type: 'RESERVED' | 'SUBMITTED' | 'UNCERTAIN' }
  | Outcome
  | { type: 'RECONCILED'; outcome: Outcome }
)

const allowed: Record<OrderState, readonly OrderEvent['type'][]> = {
  CREATED: ['RESERVED', 'REJECTED'],
  RESERVED: ['SUBMITTED', 'CANCELLED'],
  SUBMITTED: ['PARTIALLY_FILLED', 'FILLED', 'CANCELLED', 'REJECTED', 'UNCERTAIN'],
  PARTIALLY_FILLED: ['PARTIALLY_FILLED', 'FILLED', 'CANCELLED', 'UNCERTAIN'],
  UNCERTAIN: ['RECONCILED'],
  FILLED: [],
  CANCELLED: [],
  REJECTED: [],
}

function validId(id: number): boolean {
  return Number.isSafeInteger(id) && id >= 0
}

export interface ExecutionTotals {
  readonly debit: Money
  readonly credit: Money
  readonly fees: Money
}

/**
 * One simulated order within a simulation. Execution IDs are scoped to this order.
 * Events describe confirmed facts only. RESERVED moves no funds and grants no permission.
 */
export class OrderLifecycle {
  #state: OrderState = 'CREATED'
  #totals?: ExecutionTotals
  readonly #executions = new Map<number, Trade>()

  constructor(readonly order: Order) {
    if (!(order instanceof Order) || !validId(order.id)) throw new Error('Ordre invalide')
    Object.freeze(this)
  }

  get state(): OrderState {
    return this.#state
  }

  get totals(): ExecutionTotals | undefined {
    return this.#totals
  }

  get executions(): readonly Trade[] {
    return [...this.#executions.values()]
  }

  apply(event: OrderEvent): void {
    if (event.orderId !== this.order.id) throw new Error('Identifiant d’ordre incompatible')
    if (!allowed[this.#state].includes(event.type)) {
      throw new Error(`Transition interdite : ${this.#state} → ${event.type}`)
    }

    const outcome = event.type === 'RECONCILED' ? event.outcome : event
    switch (outcome.type) {
      case 'RESERVED':
      case 'SUBMITTED':
      case 'UNCERTAIN':
        if (event.type === 'RECONCILED') throw new Error('Réconciliation invalide')
        break
      case 'REJECTED':
        if (this.#totals) throw new Error('Rejet après exécution interdit')
        break
      case 'CANCELLED':
        break
      case 'PARTIALLY_FILLED':
      case 'FILLED':
        this.#recordExecution(outcome.trade, outcome.type)
        break
      default:
        throw new Error('État inconnu')
    }
    this.#state = outcome.type
  }

  #recordExecution(trade: Trade, result: 'PARTIALLY_FILLED' | 'FILLED'): void {
    if (!(trade instanceof Trade) || !validId(trade.tradeID)) throw new Error('Exécution invalide')
    const { order } = trade
    if (
      order.id !== this.order.id ||
      order.side !== this.order.side ||
      !order.pair.equals(this.order.pair) ||
      !order.amount.equals(this.order.amount)
    )
      throw new Error('Exécution étrangère à cet ordre')
    if (this.#executions.has(trade.tradeID)) throw new Error('Exécution déjà enregistrée')

    // Compute every total before changing state. Money checks units, scales and overflow.
    const previous = this.#totals
    const debit = previous ? previous.debit.add(trade.debit) : trade.debit
    const credit = previous ? previous.credit.add(trade.credit) : trade.credit
    const fees = previous ? previous.fees.add(trade.fee) : trade.fee
    if (debit.greaterThan(this.order.amount)) throw new Error('Débit cumulé supérieur au plafond')
    const exhausted = debit.equals(this.order.amount)
    if (result === 'PARTIALLY_FILLED' && exhausted) throw new Error('Aucun reliquat à exécuter')
    // A buy can finish below its fee-inclusive budget. A sale specifies a base quantity.
    if (result === 'FILLED' && this.order.side === 'sell' && !exhausted) {
      throw new Error('Quantité vendue incomplète')
    }
    this.#executions.set(trade.tradeID, trade)
    this.#totals = Object.freeze({ debit, credit, fees })
  }
}
