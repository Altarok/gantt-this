import {describe, expect, it} from 'vitest'
import {
  formatIntegerWithCommas,
  gcd,
  getDistinctPrimeFactors,
  getDivisors,
  shortenLargeNumber
} from '../src/util/math-util'

describe('getDistinctPrimeFactors', () => {

  it('returns prime factors for prime numbers', () => {
    expect(getDistinctPrimeFactors(7)).toEqual([7])
    expect(getDistinctPrimeFactors(13)).toEqual([13])
  })

  it('returns distinct prime factors for composite numbers', () => {
    expect(getDistinctPrimeFactors(12)).toEqual([2, 3])
    expect(getDistinctPrimeFactors(100)).toEqual([2, 5])
  })

  it('handles powers of a single prime', () => {
    expect(getDistinctPrimeFactors(8)).toEqual([2])
    expect(getDistinctPrimeFactors(81)).toEqual([3])
  })

  it('handles edge cases like 1', () => {
    expect(getDistinctPrimeFactors(1)).toEqual([])
  })
})

describe('getDivisors', () => {
  it('returns divisors for prime numbers', () => {
    expect(getDivisors(7)).toEqual([1, 7])
  })

  it('returns all divisors for composite numbers sorted', () => {
    expect(getDivisors(12)).toEqual([1, 2, 3, 4, 6, 12])
    expect(getDivisors(100)).toEqual([1, 2, 4, 5, 10, 20, 25, 50, 100])
  })

  it('handles squares correctly', () => {
    expect(getDivisors(9)).toEqual([1, 3, 9])
  })

  it('handles 1', () => {
    expect(getDivisors(1)).toEqual([1])
  })

  it('reverts order properly', () => {
    expect(getDivisors(12, false)).toEqual([12, 6, 4, 3, 2, 1])
    expect(getDivisors(100, false)).toEqual([100, 50, 25, 20, 10, 5, 4, 2, 1])
  })
})

describe('gcd', () => {
  it('computes greatest common divisor with Euclidean algorithm', () => {
    expect(gcd(48, 18)).toBe(6)
    expect(gcd(18, 48)).toBe(6)
    expect(gcd(17, 0)).toBe(17)
    expect(gcd(0, 17)).toBe(17)
  })
})

describe('shortenLargeNumber', () => {
  it('formats B, M, K, and 10k+ thresholds with sign handling', () => {
    expect(shortenLargeNumber(2_500_000_000)).toBe('2.5B')
    expect(shortenLargeNumber(-2_500_000_000)).toBe('-2.5B')
    expect(shortenLargeNumber(1_250_000)).toBe('1.3M')
    expect(shortenLargeNumber(350_000)).toBe('350.0K')
    expect(shortenLargeNumber(12_345)).toBe('12,345')
    expect(shortenLargeNumber(-12_345)).toBe('-12,345')
  })

  it('applies decimal place rules and year padding below 10_000', () => {
    expect(shortenLargeNumber(0)).toBe('0.000')
    expect(shortenLargeNumber(5)).toBe('5.00')
    expect(shortenLargeNumber(42)).toBe('42.0')
    expect(shortenLargeNumber(500)).toBe('500')
    expect(shortenLargeNumber(500, true)).toBe('0500')
    expect(shortenLargeNumber(42, false, 0)).toBe('42')
    expect(shortenLargeNumber(-42, true, 0)).toBe('-0042')
  })
})

describe('formatIntegerWithCommas', () => {
  it('inserts commas every three digits from the right', () => {
    expect(formatIntegerWithCommas(0)).toBe('0')
    expect(formatIntegerWithCommas(999)).toBe('999')
    expect(formatIntegerWithCommas(1000)).toBe('1,000')
    expect(formatIntegerWithCommas(1_234_567)).toBe('1,234,567')
    expect(formatIntegerWithCommas(-1_234_567)).toBe('-1,234,567')
  })
})
