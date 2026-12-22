import {describe, expect, it} from 'vitest'
import {TFile} from 'obsidian'
import {formatErrorMessage, GanttError, throwGanttError} from '../src/data/model/gantt-error'
import {ErrorId, knownErrors} from '../src/data/types/error-types'

describe('formatErrorMessage', () => {
  it('returns template unchanged when params are omitted', () => {
    expect(formatErrorMessage('Failed to reload Gantt chart.')).toBe('Failed to reload Gantt chart.')
  })

  it('replaces known placeholders and keeps missing ones intact', () => {
    const result = formatErrorMessage(
      "Can't parse date '{date}'. Month {month} is out of range for year {year}.",
      {date: '2026-13-01', month: 13}
    )

    expect(result).toBe("Can't parse date '2026-13-01'. Month 13 is out of range for year {year}.")
  })

  it('replaces falsy parameter values such as 0 and empty string', () => {
    expect(formatErrorMessage('Offset {offset}, id {id}', {offset: 0, id: ''})).toBe('Offset 0, id ')
  })
})

describe('GanttError', () => {
  it('stores metadata, message, and name', () => {
    const err = new GanttError(
      'reloadGanttFail',
      'error',
      'Failed to reload Gantt chart.',
      'general',
      'charts/main.md'
    )

    expect(err).toBeInstanceOf(Error)
    expect(err.name).toBe('GanttError')
    expect(err.id).toBe('reloadGanttFail')
    expect(err.logLevel).toBe('error')
    expect(err.message).toBe('Failed to reload Gantt chart.')
    expect(err.type).toBe('general')
    expect(err.filepath).toBe('charts/main.md')
  })
})

describe('throwGanttError', () => {
  it('throws a formatted GanttError for a known error id with optional file', () => {
    const file = {path: 'notes/event.md'} as TFile

    let caught: unknown
    try {
      throwGanttError('eventDateParseFail', {dateStr: 'bad-date', filename: 'event.md'}, file)
    } catch (err) {
      caught = err
    }

    expect(caught).toBeInstanceOf(GanttError)
    const ganttErr = caught as GanttError
    expect(ganttErr.id).toBe('eventDateParseFail')
    expect(ganttErr.logLevel).toBe(knownErrors.eventDateParseFail.level)
    expect(ganttErr.type).toBe(knownErrors.eventDateParseFail.type)
    expect(ganttErr.message).toBe("Failed to parse event date: 'bad-date' in file 'event.md'.")
    expect(ganttErr.filepath).toBe('notes/event.md')
  })

  it('throws a fallback GanttError for an unknown error id', () => {
    const unknownId = 'nonExistentErrorId' as ErrorId

    let caught: unknown
    try {
      throwGanttError(unknownId)
    } catch (err) {
      caught = err
    }

    expect(caught).toBeInstanceOf(GanttError)
    const ganttErr = caught as GanttError
    expect(ganttErr.id).toBe('nonExistentErrorId')
    expect(ganttErr.logLevel).toBe('error')
    expect(ganttErr.type).toBe('unknown')
    expect(ganttErr.message).toBe('Unknown error')
    expect(ganttErr.filepath).toBeUndefined()
  })
})
