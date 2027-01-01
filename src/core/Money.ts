class MoneyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MoneyError'

    Object.setPrototypeOf(this, MoneyError.prototype)
  }
}

export class Money {
  private readonly atomic: number
  private readonly currency: string
  private readonly atomicUnitFactor: number

  constructor(atomic: number, currency: string, atomicUnitFactor: number = 100) {
    if (!Number.isSafeInteger(atomic)) {
      throw new MoneyError('Atomic amount must be a safe integer')
    }
    if (!Number.isSafeInteger(atomicUnitFactor) || atomicUnitFactor <= 0) {
      throw new MoneyError('Atomic unit factor must be a positive safe integer')
    }
    if (typeof currency !== 'string' || !currency || /\s/.test(currency)) {
      throw new MoneyError('Currency must be a non-empty identifier without whitespace')
    }
    this.atomic = atomic
    this.currency = currency
    this.atomicUnitFactor = atomicUnitFactor
    Object.freeze(this)
  }

  static fromAtomic(atomic: number, currency: string, atomicUnitFactor: number = 100): Money {
    return new Money(atomic, currency, atomicUnitFactor)
  }

  getAtomic(): number {
    return this.atomic
  }

  getAtomicUnitFactor(): number {
    return this.atomicUnitFactor
  }

  getCurrency(): string {
    return this.currency
  }

  isZero(): boolean {
    return this.atomic === 0
  }

  isPositive(): boolean {
    return this.atomic > 0
  }

  private assertCompatible(other: Money, operation: 'add' | 'subtract' | 'compare'): void {
    if (this.currency !== other.currency) {
      throw new MoneyError(
        `Cannot ${operation} Money with different currencies: ${this.currency} and ${other.currency}`,
      )
    }
    if (this.atomicUnitFactor !== other.atomicUnitFactor) {
      throw new MoneyError(
        `Cannot ${operation} Money with different atomic unit factors: ${this.atomicUnitFactor} and ${other.atomicUnitFactor}`,
      )
    }
  }

  add(other: Money): Money {
    this.assertCompatible(other, 'add')
    return new Money(this.atomic + other.atomic, this.currency, this.atomicUnitFactor)
  }

  subtract(other: Money): Money {
    this.assertCompatible(other, 'subtract')
    return new Money(this.atomic - other.atomic, this.currency, this.atomicUnitFactor)
  }

  greaterThan(other: Money): boolean {
    this.assertCompatible(other, 'compare')
    return this.atomic > other.atomic
  }

  lessThan(other: Money): boolean {
    this.assertCompatible(other, 'compare')
    return this.atomic < other.atomic
  }

  equals(other: Money): boolean {
    this.assertCompatible(other, 'compare')
    return this.atomic === other.atomic
  }

  toString(): string {
    // Keep non-decimal scales exact without introducing a rounding policy.
    if (!/^10*$/.test(String(this.atomicUnitFactor))) {
      return `${this.atomic}/${this.atomicUnitFactor} ${this.currency}`
    }
    const magnitude = BigInt(Math.abs(this.atomic))
    const factor = BigInt(this.atomicUnitFactor)
    const unit = (magnitude / factor).toLocaleString('en-US', { minimumIntegerDigits: 2 })
    const decimals = String(factor).length - 1
    const fraction = decimals ? `.${String(magnitude % factor).padStart(decimals, '0')}` : ''
    return `${this.atomic < 0 ? '-' : ''}${unit}${fraction} ${this.currency}`
  }
}
