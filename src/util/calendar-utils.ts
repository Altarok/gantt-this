import {GroupOrCalendarSettings} from '../data/types/settings-types'
import {CalendarColor, CalendarColors} from '../data/types/calendar-types'

export function isValidColor(c?: string): c is string {
  return !!c && (c === 'none' || CSS.supports('color', c))
}

export function getCalendarColors(useCalColorForCalAxis: boolean,
                                  calendarConfigColors: string | Partial<CalendarColors> | undefined,
                                  calendarSettings?: GroupOrCalendarSettings): CalendarColors {
  let axis: CalendarColor = (useCalColorForCalAxis ? calendarSettings?.color : null) ?? 'currentColor'
  let ticks: CalendarColor = 'currentColor'
  let dates: CalendarColor = 'currentColor'

  const colors = calendarConfigColors

  if (colors) {
    if (typeof colors === 'string' && isValidColor(colors)) { // colors === 'none' || CSS.supports('color', colors)
      axis = colors
      ticks = colors
      dates = colors
    } else if (typeof colors === 'object') {
      if (isValidColor(colors.axis)) axis = colors.axis
      if (isValidColor(colors.dates)) {
        ticks = colors.dates
        dates = colors.dates
      }
      if (isValidColor(colors.ticks)) ticks = colors.ticks
    }
  }

  return {axis, ticks, dates}
}
