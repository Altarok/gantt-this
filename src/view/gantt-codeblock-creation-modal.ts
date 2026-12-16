import {App, Modal} from 'obsidian'
import FantasyGanttPlugin from '../main'
import {PluginSettings, RawChartInput} from '../data/types/settings-types'
import {Consts, Css} from '../data/constants'
import {ChartManager} from '../ctrl/gantt-chart-manager'
import {GenericModal, GenericModalInput, OutputData, UserInput} from '@Altarok/obsidian-dev-utils'

/*
 * npm update @Altarok/obsidian-dev-utils
 * npm link @Altarok/obsidian-dev-utils
 */
export class CodeBlockCreatorModal extends Modal {
  constructor(app: App, private readonly plugin: FantasyGanttPlugin) {
    super(app)
  }

  /**
   * <div class='modal-container'> <!-- Backdrop/overlay -->
   *   <div class='modal'> <!-- THIS is this.modalEl -->
   *     <div class='modal-close-button'></div>
   *     <div class='modal-content'> <!-- THIS is this.contentEl -->
   *       <!-- Your custom form/preview gets injected here -->
   *     </div>
   *   </div>
   * </div>
   */
  onOpen() {
    this.modalEl.addClass(Css.modalWidth)

    const {contentEl} = this

    contentEl.empty()

    const output: Record<string, OutputData> = {}

    const input: Readonly<UserInput>[] = defineInput(this.plugin.settings)

    const onUpdatePreview = (previewEl: HTMLElement): void => {
      previewEl.empty()

      const rawChartInput: RawChartInput = {
        eventPath: output.eventPath as string ?? undefined,
        eventPathSearchRecursive: output.eventPathSearchRecursive as boolean ?? undefined,
        calendarPath: output.calendarPath as string ?? undefined,
        calendarPathSearchRecursive: output.calendarPathSearchRecursive as boolean ?? undefined
      }

      const currentFile = this.app.workspace.getActiveFile()
      const renderer = new ChartManager(this.plugin, previewEl, rawChartInput, currentFile?.path ?? '')

      void renderer.renderGantt()
    }

    const modalInput: GenericModalInput = {
      pluginName: 'Gantt This',
      codeBlockId: Consts.CODEBLOCK_ID,
      input,
      onUpdatePreview,
      output
    }

    new GenericModal(contentEl, modalInput).display()
    contentEl.focus()
  }

  onClose() {
    this.contentEl.empty()
  }
}

function defineInput(pluginSettings: PluginSettings): UserInput[] {
  return [
    {
      type: 'expandable', prompt: 'Data sources', mandatory: false,
      openOnStart: true,
      nestedInput: [
        {
          type: 'path', prompt: 'Folder to search for timeline events.',
          key: 'eventPath', mandatory: true,
          current: pluginSettings.eventPath
        },
        {
          type: 'boolean', prompt: 'Search subfolders?',
          key: 'eventPathSearchRecursive',
          current: pluginSettings.eventPathSearchRecursive
        },
        {
          type: 'path', prompt: 'Folder to search for calendar definitions.',
          key: 'calendarPath',
          current: pluginSettings.calendarPath
        },
        {
          type: 'boolean', prompt: 'Search subfolders?',
          key: 'calendarPathSearchRecursive',
          current: pluginSettings.calendarPathSearchRecursive
        }
      ]
    },
  ]
}
