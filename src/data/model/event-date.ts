import {DatePart, ParsedDate, RepeatRule, TimeOfDay} from '../types/event-types'


export class ParsedDateImpl implements ParsedDate {
  repeatRule?: RepeatRule
  timeOfDay?: TimeOfDay
  isEstimate = false

  constructor(readonly days: number,
              readonly details: DatePart[],
              readonly display: string) {
  }

}
