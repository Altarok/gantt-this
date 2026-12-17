import {GanttGroup, GroupOrCalendarSettings} from '../data/types/settings-types'

/**
 * 0 is the highest priority (as in 'first index of an array').<br>
 * Other priorities are consecutive positive integers.
 *
 * @param objects to sort
 */
function sortGroupOrCalendarSettingsByPriority(objects: Record<string, GroupOrCalendarSettings>): [string, GroupOrCalendarSettings][] {
  return Object.entries(objects).sort(([, a], [, b]) => (a.priority ?? Infinity) - (b.priority ?? Infinity))
}

/**
 * @param calendarNames will get sorted
 * @param mappedCalendarConfigs mapped to their respective id
 */
function sortCalendarAxisByPriority(calendarNames: string[], mappedCalendarConfigs: Record<string, GroupOrCalendarSettings>): void {
  return sortGroupOrCalendarByPriority(calendarNames, mappedCalendarConfigs)
}

function sortGroupAxisByPriority(groups: string[], mappedGroupConfigs: Record<string, GroupOrCalendarSettings>): void {
  return sortGroupOrCalendarByPriority(groups, mappedGroupConfigs)
}

function sortGroupOrCalendarByPriority(strings: string[], mappedGroupConfigs: Record<string, GroupOrCalendarSettings>): void {
  strings.sort((a, b) => (mappedGroupConfigs[a]?.priority ?? Infinity) - (mappedGroupConfigs[b]?.priority ?? Infinity))
}

function fixGanttGroupPrioritySetupIfBroken(groups: GanttGroup[], mappedGroupConfigs: Record<string, GroupOrCalendarSettings>): void {

  groups.sort((a, b) => {
    const pa = mappedGroupConfigs[a.name]?.priority ?? Infinity
    const pb = mappedGroupConfigs[b.name]?.priority ?? Infinity
    return pa - pb /* a - b -> ASC -- b - a -> DESC */
  })

  let i = 0

  /* Just overwrite values now */
  Object.values(groups).forEach(grp => {
    if (mappedGroupConfigs[grp.name])
      mappedGroupConfigs[grp.name]!.priority = i++
  })

}

/*
 * TODO fixGroupOrCalendarSettingsPrioritySetupIfBroken in priority-util.ts mutates objects in place and also
 *   recomputes min/max inside the reset branch; splitting validation/normalization makes the side effect explicit.
 */
function fixGroupOrCalendarSettingsPrioritySetupIfBroken(grpOrCals: Record<string, GroupOrCalendarSettings>):
  { min: number, max: number, changed: boolean } {

  let min: number | undefined = undefined
  let max: number | undefined = undefined
  let changed = false
  let count = 0

  const priorities: number[] = []
  let valid = true

  Object.values(grpOrCals).forEach(cal => {
    count++
    const priority = cal.priority
    if (priority === undefined || priority === null || priorities.includes(priority)) {
      valid = false
    } else {
      priorities.push(priority)
      if (min === undefined || priority < min) min = priority
      if (max === undefined || priority > max) max = priority
    }
  })

  if (!valid || min !== 0 || max !== count - 1) {
    let i = 0
    min = i
    max = i

    /* Just overwrite values now */
    Object.values(grpOrCals).forEach(cal => {
      cal.priority = i
      max = i++
    })

    changed = true
  }

  return {min: min ?? 0, max: max ?? 0, changed}
}

export const Priorities = {
  sortGroupOrCalendarSettingsByPriority,

  /* 2x: Sort string arrays */
  sortCalendarAxisByPriority, sortGroupAxisByPriority,

  fixPrioritiesIfNecessary: fixGroupOrCalendarSettingsPrioritySetupIfBroken,
  fixGanttGroupPrioritySetupIfBroken
}

