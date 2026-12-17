import {ErrorDef, ErrorId, knownErrors} from '../src/data/types/error-types'
import {GanttError} from '../src/data/model/gantt-error'

export function createGanttError(id: ErrorId, message: string): GanttError {
  const errDef: ErrorDef = knownErrors[id]
  return new GanttError(id, errDef.level, message, errDef.type)
}

