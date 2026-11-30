import {App} from 'obsidian'
import {GanttItem} from '../types/event-types'
import {EventPropertyReader} from './event-property-reader'

/**
 * Resolves predecessor and successor links across Gantt items using Obsidian's
 * link cache and full file paths (`TFile.path`) rather than bare filenames.
 *
 * Normalizes raw wikilinks/Markdown link strings (stripping brackets, aliases,
 * and subpaths), resolves them relative to the source file via
 * `metadataCache.getFirstLinkpathDest`, and wires bidirectional predecessor/successor
 * ID relationships between matching items.
 *
 * @param app - Obsidian `App` instance used to resolve link paths.
 * @param items - Gantt items to index by file path and link together.
 * @param eventPropertyReader - Reader used to extract predecessor and successor links from item frontmatter.
 */
export function findPredecessorsAndSuccessors(app: App,
                                              items: GanttItem[],
                                              eventPropertyReader: EventPropertyReader) {
  const itemsByFilePath: Record<string, GanttItem[]> = {}

  items.forEach(item => {
    const filePath = item.file.path
    if (!filePath) return
    if (!itemsByFilePath[filePath]) itemsByFilePath[filePath] = [item]
    else itemsByFilePath[filePath]?.push(item)
  })

  items.forEach(item => {

    const {frontMatter, file} = item
    if (!frontMatter || !file) return

    const predecessors = eventPropertyReader.getPredecessors(frontMatter, file)
    const successors = eventPropertyReader.getSuccessors(frontMatter, file)
    if (!predecessors && !successors) return

    if (predecessors) for (const p of predecessors) if (p) {
      const targetItems = resolveLinkedItems(app, p, file.path, itemsByFilePath)
      if (!targetItems) continue

      targetItems.forEach(predecessorGtItem => {
        if (!predecessorGtItem.successors.includes(item.id))
          predecessorGtItem.successors.push(item.id)
        if (!item.predecessors.includes(predecessorGtItem.id))
          item.predecessors.push(predecessorGtItem.id)
      })
    }

    if (successors) for (const s of successors) if (s) {
      const targetItems = resolveLinkedItems(app, s, file.path, itemsByFilePath)
      if (!targetItems) continue

      targetItems.forEach(successorGtItem => {
        if (!successorGtItem.predecessors.includes(item.id))
          successorGtItem.predecessors.push(item.id)
        if (!item.successors.includes(successorGtItem.id))
          item.successors.push(successorGtItem.id)
      })
    }
  })
}

function stripObsidianLinkBrackets(input: string): string {
  return input.replace(/\[\[|]]/g, '')
}

/**
 * Handles aliases, headings, and folder paths:
 * Splitting on | and # and passing the result to getFirstLinkpathDest resolves links
 * like [[folder/Note#Section|Custom Alias]] or relative paths,
 * which raw string stripping against basename completely misses.
 * @param app
 * @param rawLink
 * @param sourcePath
 * @param itemsByFilePath
 */
function resolveLinkedItems(app: App,
                            rawLink: string,
                            sourcePath: string,
                            itemsByFilePath: Record<string, GanttItem[]>): GanttItem[] | undefined {
  const linkPath = stripObsidianLinkBrackets(rawLink)
  .split('|')[0]!
  .split('#')[0]!
  .trim()
  if (!linkPath) return undefined

  const targetFile = app.metadataCache.getFirstLinkpathDest(linkPath, sourcePath)
  if (!targetFile) return undefined

  return itemsByFilePath[targetFile.path]
}
