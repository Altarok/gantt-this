import {TimeOfDay} from '../data/types/event-types'
import {CalendarConfig} from '../data/types/calendar-types'

export const Time = {
  toHumanReadableTime
}

function toHumanReadableTime(time: TimeOfDay,
                             calConfig: CalendarConfig,
                             includeNames = false): string | null {
  if (!time.rawInput || time.timeOfDayFractions.length === 0 || !calConfig.timeOfDay) return null /* fast-fail */

  const timeOfDayConfig = calConfig.timeOfDay
  let result: string = time.rawInput

  if (includeNames) time.timeOfDayFractions.forEach((fraction, index) => {

    if (timeOfDayConfig[index]?.names && fraction.denominator === timeOfDayConfig[index]?.names.length) {
      const nameOfUnit = timeOfDayConfig[index]?.unit
      const nameOfCurrentUnit = timeOfDayConfig[index]?.names[fraction.nominator]
      if (nameOfUnit && nameOfCurrentUnit) result += ` in the ${nameOfUnit} of '${nameOfCurrentUnit}'`
    }
  })

  return result
}
