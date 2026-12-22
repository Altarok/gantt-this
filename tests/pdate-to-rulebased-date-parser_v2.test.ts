import {afterEach, describe, expect, it, vi} from 'vitest'
import {parseRuleBasedDate_v2} from '../src/data/parser/pdate-to-rulebased-date-parser_v2'
import {ParseUtilsRuleBased} from '../src/util/parser-util'
import {ParsedDate} from '../src/data/types/event-types'
import {RuleBasedCalendarConfig} from '../src/data/types/calendar-types'
import {createOptions} from './test-utils'
import {TestCalendarConfigs} from './test-configs'

function makeParsedDate(overrides: Partial<ParsedDate> = {}): ParsedDate {
  return {
    days: 100,
    details: [
      {unit: 'year', value: 1420},
      {unit: 'month', value: 2},
      {unit: 'day', value: 15}
    ],
    ...overrides
  } as ParsedDate
}

describe('parseRuleBasedDate_v2', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('resolves year, month, day, epoch suffix, and delegates to createDate', () => {
    const resolveMonthSpy = vi.spyOn(ParseUtilsRuleBased, 'resolveMonthLabel').mockReturnValue('Solmath')
    const getSuffixSpy = vi.spyOn(ParseUtilsRuleBased, 'getEpochSuffix').mockReturnValue(' SR')
    const createDateSpy = vi.spyOn(ParseUtilsRuleBased, 'createDate').mockReturnValue('1420-Solmath-15 SR')

    const calConfig: RuleBasedCalendarConfig = {
      ...TestCalendarConfigs.shire,
      delimiter: '-'
    }
    const date = makeParsedDate({days: 500})
    const options = createOptions()

    const result = parseRuleBasedDate_v2(date, calConfig, options)

    expect(result).toBe('1420-Solmath-15 SR')
    expect(resolveMonthSpy).toHaveBeenCalledWith(options, calConfig.ruleBasedDetails, 2)
    expect(getSuffixSpy).toHaveBeenCalledWith(1420, calConfig)
    expect(createDateSpy).toHaveBeenCalledWith(
      options,
      calConfig,
      500,
      ' SR',
      {year: 1420, sign: ''},
      'Solmath',
      15
    )
  })

  it('defaults missing year to 1 and shifts negative years with sign "-"', () => {
    vi.spyOn(ParseUtilsRuleBased, 'resolveMonthLabel').mockReturnValue(undefined)
    vi.spyOn(ParseUtilsRuleBased, 'getEpochSuffix').mockReturnValue('')
    const createDateSpy = vi.spyOn(ParseUtilsRuleBased, 'createDate').mockReturnValue('formatted')

    const date = makeParsedDate({
      days: -1000,
      details: [{unit: 'year', value: -5}, {unit: 'day', value: 3}]
    })

    parseRuleBasedDate_v2(date, TestCalendarConfigs.baseGregorian, createOptions())
    expect(createDateSpy).toHaveBeenCalledWith(
      expect.any(Object),
      TestCalendarConfigs.baseGregorian,
      -1000,
      '',
      {year: 5, sign: '-'},
      undefined,
      3
    )

    createDateSpy.mockClear()
    const missingYearDate = makeParsedDate({days: 1, details: []})
    parseRuleBasedDate_v2(missingYearDate, TestCalendarConfigs.baseGregorian, createOptions())
    expect(createDateSpy).toHaveBeenCalledWith(
      expect.any(Object),
      TestCalendarConfigs.baseGregorian,
      1,
      '',
      {year: 1, sign: ''},
      undefined,
      undefined
    )
  })

  it('treats year 0 as negative when noYearZero is true', () => {
    vi.spyOn(ParseUtilsRuleBased, 'resolveMonthLabel').mockReturnValue(undefined)
    vi.spyOn(ParseUtilsRuleBased, 'getEpochSuffix').mockReturnValue('')
    const createDateSpy = vi.spyOn(ParseUtilsRuleBased, 'createDate').mockReturnValue('formatted')

    const date = makeParsedDate({details: [{unit: 'year', value: 0}]})
    parseRuleBasedDate_v2(date, TestCalendarConfigs.gregorianNaturalWithoutYearZero, createOptions())

    expect(createDateSpy).toHaveBeenCalledWith(
      expect.any(Object),
      TestCalendarConfigs.gregorianNaturalWithoutYearZero,
      100,
      '',
      {year: 0, sign: '-'},
      undefined,
      undefined
    )
  })

  it('drops dayFinal when hideMonths or hideDays is true', () => {
    vi.spyOn(ParseUtilsRuleBased, 'resolveMonthLabel').mockReturnValue(undefined)
    vi.spyOn(ParseUtilsRuleBased, 'getEpochSuffix').mockReturnValue('')
    const createDateSpy = vi.spyOn(ParseUtilsRuleBased, 'createDate').mockReturnValue('formatted')

    const date = makeParsedDate()

    parseRuleBasedDate_v2(date, TestCalendarConfigs.baseGregorian, createOptions({hideMonths: true}))
    expect(createDateSpy).toHaveBeenLastCalledWith(
      expect.any(Object),
      TestCalendarConfigs.baseGregorian,
      100,
      '',
      {year: 1420, sign: ''},
      undefined,
      undefined
    )

    parseRuleBasedDate_v2(date, TestCalendarConfigs.baseGregorian, createOptions({hideDays: true}))
    expect(createDateSpy).toHaveBeenLastCalledWith(
      expect.any(Object),
      TestCalendarConfigs.baseGregorian,
      100,
      '',
      {year: 1420, sign: ''},
      undefined,
      undefined
    )
  })
})
