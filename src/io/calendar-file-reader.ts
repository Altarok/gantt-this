import {Notice, parseYaml, TFile} from 'obsidian'
import {CalendarConfig} from '../data/types/calendar-types'
import {GregorianCalendar} from '../data/fallback-calendar'
import {getCalendarFiles} from './io-util'
import {GanttError, throwGanttError} from '../data/model/gantt-error'
import {ChartContext} from '../context/chart-context'
import {parseAndCleanCalendar} from './calendar-yaml-parser'
import {debug} from '../util/debug'
import {DEFAULT_FALLBACK_CALENDAR} from "../data/consts/default-plugin-settings";

const yamlRegex = /```yaml\s([\s\S]*?)```/

export async function cacheKnownCalendars(chartCtx: ChartContext,
                                          rawChartInputCalendar?: string) {
  const calendarIDs: string[] = chartCtx.settings.calendars.map(c => c.id)

  if (calendarIDs?.length === 0) throwGanttError('noRegisteredCalendar')
  else chartCtx.diagnostics.totalCalendars = calendarIDs.length

  if (rawChartInputCalendar) calendarIDs.push(rawChartInputCalendar)

  await getCalendarDefinitions(calendarIDs, chartCtx)
}


export async function getCalendarDefinition(calendarID: string,
                                            chartCtx: ChartContext): Promise<CalendarConfig | undefined> {

  const cachedCalendarConfig: CalendarConfig | undefined = chartCtx.calendarCache.get(calendarID)
  if (cachedCalendarConfig) return cachedCalendarConfig

  await getCalendarDefinitions([calendarID], chartCtx)

  return chartCtx.calendarCache.get(calendarID)
}

/**
 * Reads folder contents and build calendar definitions.
 * @param calendarIDs name reference of calendar, must  match front-matter property
 * @param chartCtx
 */
async function getCalendarDefinitions(calendarIDs: string[],
                                      chartCtx: ChartContext): Promise<void> {
  if (!calendarIDs || calendarIDs.length < 1 || !chartCtx.settings) return

  const allKnownCalendarIDs: string[] = chartCtx.settings.calendars.map(c => c.id)
  const calendarCache = chartCtx.calendarCache

  // const calendarsNotAlreadyLoaded: string[] = filterNonExistentCalendars(chartCtx, calendarIDs)

  const allFiles: TFile[] = getCalendarFiles(chartCtx)

  // const mappedFiles: Record<string, TFile> = filterMatchingCalendarFiles(allFiles, calendarsNotAlreadyLoaded, chartCtx)
  //   > !chartCtx.calendarCache.get(c))
  // }
  for (const file of allFiles) {
    const fileMetadata = chartCtx.metadataCache.getFileCache(file)
    if (!fileMetadata?.frontmatter) continue
    const calendarID = chartCtx.propertyReader.getCalendarId(fileMetadata.frontmatter, file)
    if (!calendarID) continue /* nothing to load */
    if (calendarCache.get(calendarID)) continue /* already loaded - TODO compare! */
    if (!allKnownCalendarIDs.includes(calendarID)) chartCtx.addLog('unregisteredCalendar', {calendarID})
    try {
      await loadCalendar(chartCtx, calendarID, file)
    } catch (err) {
      if (err instanceof GanttError) chartCtx.addErr(err, file)
    }
  }
}

async function loadCalendar(chartCtx: ChartContext, calendarID: string, file?: TFile): Promise<void> {

  if (!calendarID) return
  if (!file) return fallbackIfGregorian(calendarID, chartCtx)

  const content = await chartCtx.vault.read(file)
  const match = yamlRegex.exec(content)

  if (!match?.[1]) return

  try {
    const newCalendarConfig = parseYaml(match[1]) as CalendarConfig
    parseAndCleanCalendar(newCalendarConfig, file.path, calendarID, chartCtx)
  } catch (err) {
    if (err instanceof GanttError) {
      chartCtx.addErr(err, file)
    } else if (err instanceof Error && err.name === 'YAMLParseError') {
      const yamlErr = err as Error & { code?: string; linePos?: { line: number; col: number }[] }
      let suffix = ''
      if (yamlErr.linePos?.[0]) {
        const {line, col} = yamlErr.linePos[0]
        suffix = ` Problem at line ${line}, column ${col}.`
      }
      const description = `YAMLParseError. ${yamlErr.code ?? ''}. ${suffix}`
      chartCtx.addLog('calendarYAMLParseError', {id: calendarID, description}, file)
      debug.warn(`YAML Parse Error [${yamlErr.code}]: ${yamlErr.message}`)
    }
  }
}


function fallbackIfGregorian(calendarId: string, chartCtx: ChartContext,): void {
  if (calendarId === DEFAULT_FALLBACK_CALENDAR) {
    new Notice(`Failed to load 'gregorian' calendar. Will use pre-set fallback.`)
    chartCtx.calendarCache.set(calendarId, GregorianCalendar)
  }
}
