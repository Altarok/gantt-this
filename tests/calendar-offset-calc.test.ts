import {describe, expect, it} from 'vitest'
import {TestCalendarConfigs} from './test-configs'
import {runOffsetCalculations} from '../src/calculations/calendar-offset-calc'

const calendarWithoutMonths = TestCalendarConfigs.gregorianWithoutMonths
const gregorianCalConfig = TestCalendarConfigs.baseGregorian
const shireCalConfig = TestCalendarConfigs.shire
const mayanCalConfig = TestCalendarConfigs.mayan
const frenchRevolutionCalConfig = TestCalendarConfigs.frenchRevolution

describe('Calendar offset calculations are done correctly for', () => {

  it('gregorian calendar', () => {
    const calculatedOffsetToDayZero = runOffsetCalculations(gregorianCalConfig.sharedOffset)
    expect(calculatedOffsetToDayZero).toBe(gregorianCalConfig.offsetToDayZero)
    expect(calculatedOffsetToDayZero).toBe(0)
  })


  it('gregorian calendar without months', () => {
    const calculatedOffsetToDayZero = runOffsetCalculations(calendarWithoutMonths.sharedOffset)
    expect(calculatedOffsetToDayZero).toBe(calendarWithoutMonths.offsetToDayZero)
    expect(calculatedOffsetToDayZero).toBe(0)
  })

  it('Shire calendar', () => {
    const calculatedOffsetToDayZero = runOffsetCalculations(shireCalConfig.sharedOffset)
    expect(calculatedOffsetToDayZero).toBe(shireCalConfig.offsetToDayZero)
    expect(calculatedOffsetToDayZero).toBe(-8)
  })

  it('Mayan calendar', () => {
    const calculatedOffsetToDayZero = runOffsetCalculations(mayanCalConfig.sharedOffset)
    expect(calculatedOffsetToDayZero).toBe(mayanCalConfig.offsetToDayZero)
    expect(calculatedOffsetToDayZero).toBe(-1_137_507)
  })

  it('French Revolution calendar', () => {
    const calculatedOffsetToDayZero = runOffsetCalculations(frenchRevolutionCalConfig.sharedOffset)
    expect(calculatedOffsetToDayZero).toBe(frenchRevolutionCalConfig.offsetToDayZero)
    expect(calculatedOffsetToDayZero).toBe(654_415)
  })

  it('mock data (null)', () => {
    const calculatedOffsetToDayZero = runOffsetCalculations()
    expect(calculatedOffsetToDayZero).toBe(0)
  })

  /*
   * Month and day must be greater than zero
   */
  it('mock data (month and day get switched to 1)', () => {
    let calculatedOffsetToDayZero = runOffsetCalculations({year: 0, month: 0, day: 0})
    /* = 0000-01-01 */
    expect(calculatedOffsetToDayZero).toBe(-365)

    calculatedOffsetToDayZero = runOffsetCalculations({year: 0, month: -3, day: -12})
    /* = 0000-01-01 */
    expect(calculatedOffsetToDayZero).toBe(-365)
  })

})

