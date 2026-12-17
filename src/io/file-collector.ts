import {TFile} from 'obsidian'
import {getEventFiles} from './io-util'
import {ChartContext} from '../context/chart-context'

/**
 * Search and filter files, then parse to {@link GanttItem}s.
 * Call from outside Obsidian's Bases.
 * @param chartCtx
 */
export function getFilteredFiles(chartCtx: ChartContext): TFile[] {

  const allFiles = getEventFiles(chartCtx)

  const {frontMatterProperty_gantt_this_optional} = chartCtx.settings
  const metadataCache = chartCtx.metadataCache

  return allFiles.filter(f => {
    const frontMatter = metadataCache.getFileCache(f)?.frontmatter

    if (!frontMatter) return false

    return frontMatterProperty_gantt_this_optional || chartCtx.propertyReader.isFileMarkedAsEvent(frontMatter, f)
  })
}
