import {App, Modal} from 'obsidian'
import {IconSuggest} from './icon-suggest'

export type IconPickerModalOptions = {
  iconIds: readonly string[]
  initialValue?: string
  onSelect: (iconId: string) => void
}

/**
 * Compact modal providing a live search input and filtered icon suggestions
 * when triggered from a context menu.
 */
export class IconPickerModal extends Modal {
  private readonly iconIds: readonly string[]
  private readonly initialValue?: string
  private readonly onSelect: (iconId: string) => void
  private suggest?: IconSuggest

  constructor(app: App, options: IconPickerModalOptions) {
    super(app)
    this.iconIds = options.iconIds
    this.initialValue = options.initialValue
    this.onSelect = options.onSelect
  }

  onOpen(): void {
    const {contentEl} = this
    contentEl.empty()
    contentEl.addClass('gantt-icon-picker-modal')

    this.setTitle('Choose icon')

    const inputEl = contentEl.createEl('input', {
      type: 'search',
      placeholder: 'Type to filter icons...',
      cls: 'gantt-icon-picker-input',
    })

    if (this.initialValue) {
      inputEl.value = this.initialValue
    }

    this.suggest = new IconSuggest(this.app,
      inputEl,
      this.iconIds,
      iconId => {
        this.onSelect(iconId)
        this.close()
      })

    window.requestAnimationFrame(() => {
      inputEl.focus()
      inputEl.select()
      inputEl.dispatchEvent(new Event('input'))
    })
  }

  onClose(): void {
    this.suggest?.close()
    this.suggest = undefined
    this.contentEl.empty()
  }
}
