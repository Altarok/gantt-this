import {CalendarConfig} from '../types/calendar-types'
import {TimeOfDay} from '../types/event-types'
import {TimeOfDayImpl} from '../model/event-time'
import {throwGanttError} from '../model/gantt-error'
import {Fraction} from "../types/types"

export const TimeParser = {
  /** Parses raw string input to {@link TimeOfDay} object. */
  fromRawInput,
  /** Parses existing {@link TimeOfDay} object to human-readable time. */
  toHumanReadableTime
}

function fromRawInput(rawTimeOfDayInput?: string,
                      calendarConfig?: CalendarConfig): TimeOfDay {

  if (!rawTimeOfDayInput) throwGanttError('timeOfDayInvalidFormat', {time: String(rawTimeOfDayInput)})
  if (!calendarConfig?.timeOfDay) throwGanttError('timeOfDayMissingCalConfigForDate', {time: rawTimeOfDayInput})

  const timeConfig = calendarConfig.timeOfDay
  const timeInputSegments = rawTimeOfDayInput.split(':').filter(Boolean)
  if (!timeInputSegments.length) throwGanttError('timeOfDayInvalidFormat', {time: rawTimeOfDayInput})

  const joinedSegmentCount = Math.min(timeInputSegments.length, timeConfig.length)

  const timeOfDayFractions: Fraction[] = []

  let fractionOf1DayValue = 0
  let currUnitFragment = 1

  for (let i = 0; i < joinedSegmentCount; i++) {

    const timeConfigUnit = timeConfig[i]
    const timeInputSegment = Number(timeInputSegments[i])

    if (!timeConfigUnit) throwGanttError('timeOfDayInvalidConfig', {time: rawTimeOfDayInput})
    if (Number.isNaN(timeInputSegment))
      throwGanttError('timeOfDayInvalidSegment', {time: rawTimeOfDayInput, segment: String(timeInputSegments[i])})

    const {count} = timeConfigUnit

    if (timeInputSegment < 0 || timeInputSegment > count)
      throwGanttError('timeOfDaySegmentOutOfBounds', {time: rawTimeOfDayInput, segment: timeInputSegment})

    fractionOf1DayValue = fractionOf1DayValue + currUnitFragment * (timeInputSegment / count)
    currUnitFragment = currUnitFragment / count
    timeOfDayFractions.push({nominator: timeInputSegment, denominator: count})
  }

  if (fractionOf1DayValue < 0 || fractionOf1DayValue > 1)
    throwGanttError('timeOfDayOutOfBounds', {time: rawTimeOfDayInput})

  return new TimeOfDayImpl(rawTimeOfDayInput, fractionOf1DayValue, timeOfDayFractions)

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
