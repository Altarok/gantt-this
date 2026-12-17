import {Fraction, TimeOfDay} from '../types/event-types'

export const NO_TIME_OF_DAY: TimeOfDay = {rawInput: '', fractionOfDay: 0, timeOfDayFractions: []}

export class TimeOfDayImpl implements TimeOfDay {

  constructor(readonly rawInput: string,
              readonly fractionOfDay: number,
              readonly timeOfDayFractions: Fraction[]) {
  }

}
