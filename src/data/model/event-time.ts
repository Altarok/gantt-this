import {Fraction, TimeOfDay} from '../event-types'

export const NO_TIME_OF_DAY: TimeOfDay = {input: '', value: 0, timeOfDayFractions: []}

export class TimeOfDayImpl implements TimeOfDay {

  constructor(readonly input: string,
              readonly value: number,
              readonly timeOfDayFractions: Fraction[]) {
  }

}
