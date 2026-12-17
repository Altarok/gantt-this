import {GanttRenderEngine} from '../render/svg-drawer'
import {CalendarConfig} from '../data/types/calendar-types'
import {Moon, MoonDrawData, SingleMoonDrawData} from '../data/types/moon-types'
import {getDivisors} from '../util/math-util'
import {throwGanttError} from "../data/model/gantt-error";

/** Minimum distance threshold to render without icon overlap */
const MIN_ICON_SPACING_PX = 20

function createDefaultSingleMoonData(index: number, moon: Moon): SingleMoonDrawData {
  return {
    index,
    color: moon.color ?? 'currentColor',
    colorBg: moon.colorBg ?? 'black',
    positions: []
  }
}

/**
 * Calculates and returns draw data for all visible moon phases across configured lunar cycles.
 *
 * @param engine - The Gantt render engine for coordinate mapping.
 * @param calendarConfig - Configuration object containing moon definitions.
 * @param startDaysValue - Start day of the current viewport.
 * @param endDaysValue - End day of the current viewport.
 * @param effectiveStartDay - Effective start day including buffer bounds.
 * @param effectiveEndDay - Effective end day including buffer bounds.
 * @param renderWidth - Total width of the area in pixels.
 */
export function calculateMoonPositions(engine: GanttRenderEngine,
                                       calendarConfig: CalendarConfig,
                                       startDaysValue: number,
                                       endDaysValue: number,
                                       effectiveStartDay: number,
                                       effectiveEndDay: number,
                                       renderWidth: number): MoonDrawData {

  const moons = calendarConfig.moons ?? []

  const moonDrawData: MoonDrawData = {
    moonCount: moons.length,
    moons: []
  }

  if (moons.length === 0) return moonDrawData /* fast-fail */

  moons.forEach((moon: Moon, index) => {
    if (Number.isNaN(moon.offset)) throwGanttError('moonMissingOffset', {id: calendarConfig.id})

    const cycles: number[] = (typeof moon.cycle === 'number') ? [moon.cycle] : moon.cycle
    const cyclesCount = cycles.length
    if (cycles.length === 0) throwGanttError('moonMissingCycle', {id: calendarConfig.id})

    const totalCycleLength = cycles.reduce((sum, c) => sum + c, 0)
    const phases = moon.phases ?? 4
    const phaseSteps: number[] = []

    for (const cycle of cycles) {
      if (Number.isNaN(cycle) || cycle <= 0) throwGanttError('moonMissingCycle', {id: calendarConfig.id})

      const phaseStep: number | undefined = calculatePhaseStepsForThisMoon(engine, cycle, phases)
      if (!phaseStep) return /* fast-fail */
      phaseSteps.push(phaseStep)
    }

    /* Use first moon for offset calculation */
    const offset = (moon.offset + calendarConfig.offsetToDayZero) % cycles[0]!

    /*
     * Determine the range of cycle indices (k) that intersect with the
     * current viewport boundaries (plus a 1-cycle safety buffer).
     */
    const minSuperCycle = Math.floor((effectiveStartDay - offset) / totalCycleLength) - 1
    const maxSuperCycle = Math.ceil((effectiveEndDay - offset) / totalCycleLength) + 1

    const singleMoonDrawData: SingleMoonDrawData = createDefaultSingleMoonData(index, moon)
    moonDrawData.moons.push(singleMoonDrawData)

    /* Helper closure to validate viewport bounds and collect visible moon data */
    const renderPhaseIfVisible = (x: number, exactDay: number, step: number, phase: number) => {
      if (exactDay < effectiveStartDay || exactDay > effectiveEndDay) return
      if (exactDay < startDaysValue || exactDay > endDaysValue) return
      if (x >= 0 && x <= renderWidth) singleMoonDrawData.positions.push({xPos: x, step, phase})
    }

    /* Iterate through all lunar cycles falling within the visible render range */
    for (let superIndex = minSuperCycle; superIndex <= maxSuperCycle; superIndex++) {
      let cycleStartDay = superIndex * totalCycleLength + offset

      for (let cycleIndex = 0; cycleIndex < cyclesCount; cycleIndex++) {
        const currentCycle = cycles[cycleIndex]!
        const currentPhaseStep = phaseSteps[cycleIndex]!

        /* Iterate through all lunar cycles falling within 2 new moons */
        for (let step = 0; step < phases; step = step + currentPhaseStep) {
          const progress = step / phases
          const exactDay = cycleStartDay + progress * currentCycle

          const xPos = engine.getXPosition(exactDay)
          renderPhaseIfVisible(xPos, exactDay, step, phases)
        }

        cycleStartDay += currentCycle

      }
    }

  })

  return moonDrawData
}

/**
 * Calculate number of moon phases to render between two full moons.
 */
function calculatePhaseStepsForThisMoon(engine: GanttRenderEngine,
                                        cycle: number,
                                        phases: number): number | undefined {

  let result: number | undefined
  const singleStep = cycle / phases

  const x0 = engine.getXPosition(0)

  const descendingDivisors = getDivisors(phases, false)

  for (const divisor of descendingDivisors) {
    /* check if we can draw moons at this distance */
    const x1 = engine.getXPosition(divisor * singleStep)
    const distanceOnScreen = Math.abs(x1 - x0)

    if (distanceOnScreen < MIN_ICON_SPACING_PX) break

    result = divisor
  }

  return result
}
