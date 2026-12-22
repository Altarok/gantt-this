import {ErrorDef, ErrorId, knownErrors} from '../src/data/types/error-types'
import {GanttError} from '../src/data/model/gantt-error'
import {DateCreationOptions} from '../src/data/types/parameter-option-types'

export function createGanttError(id: ErrorId, message: string): GanttError {
  const errDef: ErrorDef = knownErrors[id]
  return new GanttError(id, errDef.level, message, errDef.type)
}


/**
 * Builds a complete DateCreationOptions fixture with sensible defaults.
 *
 * @param overrides - Partial option flags to override defaults
 * @returns Complete date creation options object
 */
export function createOptions(overrides: Partial<DateCreationOptions> = {}): DateCreationOptions {
  return {
    forceInputFormat: false,
    useFullWeekdayNames: false,
    isEstimate: false,
    hideDays: false,
    hideMonths: false,
    hideWeekdays: false,
    ...overrides
  }
}

