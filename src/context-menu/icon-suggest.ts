import {AbstractInputSuggest, App, setIcon} from 'obsidian'

export type IconEntry = {
  id: string
  searchText: string
}

/**
 * Searchable icon picker backed by a pre-indexed list of icon IDs.
 * Limits rendered DOM nodes to keep typing responsive across large icon sets.
 */
export class IconSuggest extends AbstractInputSuggest<IconEntry> {
  private readonly entries: IconEntry[]
  private readonly onSelectIcon: (iconId: string) => void
  private readonly maxResults: number

  constructor(app: App,
              inputEl: HTMLInputElement,
              iconIds: readonly string[],
              onSelectIcon: (iconId: string) => void,
              maxResults = 60) {
    super(app, inputEl)
    this.entries = iconIds.map(id => ({
      id,
      searchText: id.toLowerCase().replace(/[-_]+/g, ' '),
    }))
    this.onSelectIcon = onSelectIcon
    this.maxResults = maxResults
  }

  protected getSuggestions(query: string): IconEntry[] {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (terms.length === 0) {
      return this.entries.slice(0, this.maxResults)
    }

    const matches: { entry: IconEntry, score: number }[] = []

    for (const entry of this.entries) {
      if (!terms.every(term => entry.searchText.includes(term))) {
        continue
      }

      const firstTerm = terms[0] ?? ''
      let score = 1
      if (entry.id === firstTerm) {
        score = 5
      } else if (entry.id.startsWith(firstTerm)) {
        score = 4
      } else if (entry.searchText.split(' ').some(part => part === firstTerm)) {
        score = 3
      } else if (entry.searchText.split(' ').some(part => part.startsWith(firstTerm))) {
        score = 2
      }

      matches.push({entry, score})
    }

    matches.sort((a, b) =>
      b.score - a.score || a.entry.id.localeCompare(b.entry.id))
    return matches.slice(0, this.maxResults).map(item => item.entry)
  }

  renderSuggestion(entry: IconEntry, el: HTMLElement): void {
    el.addClass('gantt-icon-suggest-item')
    const iconSpan = el.createSpan({cls: 'gantt-icon-suggest-preview'})
    setIcon(iconSpan, entry.id)
    el.createSpan({text: entry.id, cls: 'gantt-icon-suggest-label'})
  }

  selectSuggestion(entry: IconEntry): void {
    this.onSelectIcon(entry.id)
    this.close()
  }
}
