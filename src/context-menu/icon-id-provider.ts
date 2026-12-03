import {getIcon, getIconIds} from 'obsidian'

export function getAvailableIconIds(): string[] {
  const iconIds = getIconIds()
  const uniqueIds = Array.from(new Set(iconIds))
  const validIds: string[] = []

  for (const id of uniqueIds) {
    try {
      if (!id.includes(' ') && getIcon(id) !== null) {
        validIds.push(id)
      }
    } catch {
      // Skip broken or malformed custom icon definitions
    }
  }

  return validIds.sort((a, b) => a.localeCompare(b))
  // return uniqueIds.sort((a, b) => a.localeCompare(b))
}
