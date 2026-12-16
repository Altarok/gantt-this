import {CalendarConfig} from '../types/calendar-types'
import {Fraction, TimeOfDay} from '../types/event-types'
import {TimeOfDayImpl} from '../model/event-time'

export function parseTimeOfDay(rawTimeOfDayInput?: string,
                               calendarConfig?: CalendarConfig): TimeOfDay | undefined {
  /*
   * TODO add warnings to all of those `return`
   */
  if (!rawTimeOfDayInput || !calendarConfig?.timeOfDay) return

  const {timeOfDay: timeConfig} = calendarConfig
  const timeInputSegments = rawTimeOfDayInput.split(':').filter(Boolean)
  if (!timeInputSegments.length) return

  const joinedSegmentCount = Math.min(timeInputSegments.length, timeConfig.length)

  const timeOfDayFractions: Fraction[] = []

  let value = 0
  let lastUnitFragment = 1

  for (let index = 0; index < joinedSegmentCount; index++) {

    const timeConfigUnit = timeConfig[index]
    const timeInputSegment = Number(timeInputSegments[index])

    if (!timeConfigUnit || Number.isNaN(timeInputSegment)) return

    const {count} = timeConfigUnit

    if (timeInputSegment < 0 || timeInputSegment > count) return


    value = value + lastUnitFragment * (timeInputSegment / count)
    lastUnitFragment = lastUnitFragment / count
    timeOfDayFractions.push({nominator: timeInputSegment, denominator: count})
  }

  if (value < 0 || value > 1) return

  return new TimeOfDayImpl(rawTimeOfDayInput, value, timeOfDayFractions)

}

