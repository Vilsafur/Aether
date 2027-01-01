import { describe, expect, it } from 'vitest'
import { Money } from '../../src/core/Money.js'

describe('Money', () => {
  it('should create a Money instance', () => {
    const money = new Money(100, 'USD')
    expect(money.getAtomic()).toBe(100)
    expect(money.getCurrency()).toBe('USD')
  })

  it('should add two Money instances with the same currency', () => {
    const money1 = new Money(100, 'USD')
    const money2 = new Money(50, 'USD')
    const result = money1.add(money2)
    expect(result.getAtomic()).toBe(150)
    expect(result.getCurrency()).toBe('USD')
  })

  it('should throw an error when adding Money instances with different currencies', () => {
    const money1 = new Money(100, 'USD')
    const money2 = new Money(50, 'EUR')
    expect(() => money1.add(money2)).toThrow(
      'Cannot add Money with different currencies: USD and EUR',
    )
  })

  it('should subtract two Money instances with the same currency', () => {
    const money1 = new Money(100, 'USD')
    const money2 = new Money(50, 'USD')
    const result = money1.subtract(money2)
    expect(result.getAtomic()).toBe(50)
    expect(result.getCurrency()).toBe('USD')
  })

  it('should throw an error when subtracting Money instances with different currencies', () => {
    const money1 = new Money(100, 'USD')
    const money2 = new Money(50, 'EUR')
    expect(() => money1.subtract(money2)).toThrow(
      'Cannot subtract Money with different currencies: USD and EUR',
    )
  })

  it('should compare two Money instances with the same currency', () => {
    const money1 = new Money(100, 'USD')
    const money2 = new Money(50, 'USD')
    expect(money1.greaterThan(money2)).toBe(true)
    expect(money1.lessThan(money2)).toBe(false)
    expect(money1.equals(money2)).toBe(false)
  })

  it('should throw an error when comparing Money instances with different currencies', () => {
    const money1 = new Money(100, 'USD')
    const money2 = new Money(50, 'EUR')
    expect(() => money1.greaterThan(money2)).toThrow(
      'Cannot compare Money with different currencies: USD and EUR',
    )
    expect(() => money1.lessThan(money2)).toThrow(
      'Cannot compare Money with different currencies: USD and EUR',
    )
    expect(() => money1.equals(money2)).toThrow(
      'Cannot compare Money with different currencies: USD and EUR',
    )
  })

  it('should return a string representation of Money', () => {
    const money = new Money(12345, 'USD')
    expect(money.toString()).toBe('123.45 USD')
  })

  it('should correctly identify zero and positive Money', () => {
    const zeroMoney = new Money(0, 'USD')
    const positiveMoney = new Money(100, 'USD')
    expect(zeroMoney.isZero()).toBe(true)
    expect(zeroMoney.isPositive()).toBe(false)
    expect(positiveMoney.isZero()).toBe(false)
    expect(positiveMoney.isPositive()).toBe(true)
  })
})

describe('Money invariants', () => {
  const invalidIntegers = [
    0.1,
    -0.5,
    Number.NaN,
    Infinity,
    -Infinity,
    Number.MAX_SAFE_INTEGER + 1,
    Number.MIN_SAFE_INTEGER - 1,
  ]

  it.each(invalidIntegers)('rejects invalid atomic amount %s at both entry points', (amount) => {
    expect(() => new Money(amount, 'EUR')).toThrow('Atomic amount')
    expect(() => Money.fromAtomic(amount, 'EUR')).toThrow('Atomic amount')
  })

  it.each([0, -1, ...invalidIntegers])('rejects invalid unit factor %s', (factor) => {
    expect(() => Money.fromAtomic(1, 'EUR', factor)).toThrow('Atomic unit factor')
  })

  it.each(['', ' ', 'EUR ', 'E UR'])('rejects ambiguous currency %s', (currency) => {
    expect(() => new Money(1, currency)).toThrow('Currency')
  })

  it.each([
    'add',
    'subtract',
    'greaterThan',
    'lessThan',
    'equals',
  ] as const)('rejects incompatible scales in %s even for zero', (operation) => {
    const amount = new Money(0, 'XBT', 100_000_000)
    expect(() => amount[operation](new Money(0, 'XBT'))).toThrow('different atomic unit factors')
  })

  it('accepts both safe limits and rejects overflow in either direction', () => {
    const min = new Money(Number.MIN_SAFE_INTEGER, 'EUR')
    const max = new Money(Number.MAX_SAFE_INTEGER, 'EUR')
    const one = new Money(1, 'EUR')
    expect(() => max.add(one)).toThrow('Atomic amount')
    expect(() => min.subtract(one)).toThrow('Atomic amount')
    expect(min.add(max).isZero()).toBe(true)
    expect(max.getAtomic()).toBe(Number.MAX_SAFE_INTEGER)
    expect(min.getAtomic()).toBe(Number.MIN_SAFE_INTEGER)
  })

  it('preserves both operands and scale through arithmetic', () => {
    const first = new Money(2, 'XBT', 100_000_000)
    const second = Money.fromAtomic(3, 'XBT', 100_000_000)
    expect(Object.isFrozen(first)).toBe(true)
    expect(Reflect.set(first, 'atomic', 42)).toBe(false)
    expect(first.add(second).subtract(second).equals(first)).toBe(true)
    expect(first.subtract(second).toString()).toBe('-00.00000001 XBT')
    expect(first.getAtomic()).toBe(2)
    expect(second.getAtomic()).toBe(3)
  })

  it('formats valid scales exactly at the safe integer limit', () => {
    expect(new Money(Number.MAX_SAFE_INTEGER, 'XBT', 100_000_000).toString()).toBe(
      '90,071,992.54740991 XBT',
    )
    expect(new Money(12, 'JPY', 1).toString()).toBe('12 JPY')
    expect(new Money(1, 'UNIT', 3).toString()).toBe('1/3 UNIT')
  })
})
