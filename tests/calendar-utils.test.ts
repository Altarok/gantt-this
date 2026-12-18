import {beforeEach, describe, expect, it, vi} from 'vitest'
import {getCalendarColors, isValidColor} from '../src/util/calendar-utils'
import {GroupOrCalendarSettings} from '../src/data/types/settings-types'

const calendarSettings: GroupOrCalendarSettings = {id: 'g1', visible: true, color: 'red'}

describe('isValidColor', () => {
  beforeEach(() => {
    vi.stubGlobal('CSS', {
      supports: vi.fn((_prop: string, value: string) =>
        ['#ff0000', 'rgb(1, 2, 3)', 'rebeccapurple'].includes(value)
      )
    })
  })

  it('accepts "none" and CSS-supported color strings', () => {
    expect(isValidColor('none')).toBe(true)
    expect(isValidColor('#ff0000')).toBe(true)
    expect(isValidColor('rgb(1, 2, 3)')).toBe(true)
  })

  it('rejects missing, empty, or unsupported color strings', () => {
    expect(isValidColor(undefined)).toBe(false)
    expect(isValidColor('')).toBe(false)
    expect(isValidColor('not-a-color')).toBe(false)
  })
})

describe('getCalendarColors', () => {
  beforeEach(() => {
    vi.stubGlobal('CSS', {
      supports: vi.fn((_prop: string, value: string) =>
        ['#ff0000', '#00ff00', '#0000ff', 'red'].includes(value)
      )
    })
  })

  it('defaults all channels to currentColor when calendar has no colors', () => {
    expect(getCalendarColors(false, undefined)).toEqual({
      axis: 'currentColor',
      ticks: 'currentColor',
      dates: 'currentColor'
    })
  })

  it('uses group/calendar config color for axis when colorCodeCalendarAxes is enabled', () => {
    expect(getCalendarColors(true, undefined, calendarSettings)).toEqual({
      axis: 'red',
      ticks: 'currentColor',
      dates: 'currentColor'
    })
  })

  it('ignores group config color when colorCodeCalendarAxes is disabled', () => {
    expect(getCalendarColors(false, undefined, calendarSettings)).toEqual({
      axis: 'currentColor',
      ticks: 'currentColor',
      dates: 'currentColor'
    })
  })

  it('applies a valid string color to all channels and overrides axis', () => {
    expect(getCalendarColors(true, '#ff0000', calendarSettings)).toEqual({
      axis: '#ff0000',
      ticks: '#ff0000',
      dates: '#ff0000'
    })
  })

  it('accepts "none" as a string color override', () => {
    expect(getCalendarColors(true, 'none')).toEqual({
      axis: 'none',
      ticks: 'none',
      dates: 'none'
    })
  })

  it('ignores invalid string colors', () => {
    expect(getCalendarColors(true, 'invalid-color', calendarSettings)).toEqual({
      axis: 'red',
      ticks: 'currentColor',
      dates: 'currentColor'
    })
  })

  it('applies per-channel object colors and lets dates seed ticks unless ticks is valid', () => {
    const colors = {axis: '#ff0000', dates: '#00ff00'}

    expect(getCalendarColors(true, colors, calendarSettings)).toEqual({
      axis: '#ff0000',
      ticks: '#00ff00',
      dates: '#00ff00'
    })

    const colors2 = {axis: 'invalid-axis', dates: '#00ff00', ticks: '#0000ff'}

    expect(getCalendarColors(true, colors2, calendarSettings)).toEqual({
      axis: 'red',
      ticks: '#0000ff',
      dates: '#00ff00'
    })

    const colors3 = {axis: 'invalid-axis', dates: '#00ff00', ticks: 'foo'}

    expect(getCalendarColors(true, colors3, calendarSettings)).toEqual({
      axis: 'red',
      ticks: '#00ff00',
      dates: '#00ff00'
    })

    const colors4 = {axis: 'invalid-axis', dates: '00ff00', ticks: 'red'}

    expect(getCalendarColors(true, colors4, calendarSettings)).toEqual({
      axis: 'red',
      ticks: 'red',
      dates: 'currentColor'
    })
  })
})
