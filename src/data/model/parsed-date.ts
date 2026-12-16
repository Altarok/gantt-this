import {DatePart, ParsedDate, RepeatRule, TimeOfDayParsed} from '../../types/event-types'


export class ParsedDateImpl implements ParsedDate {
  repeatRule?: RepeatRule
  timeOfDay?: TimeOfDayParsed
  isEstimate = false

  constructor(readonly days: number,
              readonly details: DatePart[],
              readonly display: string) {
  }

}
