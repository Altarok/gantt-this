import {GroupOrCalendarSettings} from '../data/types/settings-types'

export function createFallbackGroupConfig(groupName: string): GroupOrCalendarSettings {
  return {
    id: groupName,
    visible: true,
    unknown: true
  }
}
