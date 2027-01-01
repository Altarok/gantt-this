import {Modal} from 'obsidian'
import FantasyGanttPlugin from '../main'
import {Consts} from '../data/constants'
import {GenericModal, GenericModalInput, OutputData, UserInput} from '@Altarok/obsidian-dev-utils'
import {GanttRenderEngine} from '../render/svg-drawer'
import {ChartContext} from '../context/chart-context'
import {SettingsContext} from '../context/settings-context'
import {DateFormatter} from '../data/parser/date-to-string-parser'
import {CalendarConfig} from '../data/types/calendar-types'

/*
 * npm update @Altarok/obsidian-dev-utils
 * npm link @Altarok/obsidian-dev-utils
 */
export class FileCreationModal extends Modal {
  readonly startCalConfig: CalendarConfig
  readonly startDate: string

  constructor(readonly plugin: FantasyGanttPlugin,
              readonly renderEngine: GanttRenderEngine,
              readonly chartContext: ChartContext,
              readonly dayFromPosition: number,
              readonly groupFromPosition: string) {
    super(plugin.app)
    this.startCalConfig = this.chartContext.mainCalendarConfig
    this.startDate = DateFormatter.forAxis(dayFromPosition, this.startCalConfig)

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
    // this.modalEl.addClass(Css.modalWidth)
    const {contentEl} = this

    contentEl.empty()

    const output: Record<string, OutputData> = {}

    const input: Readonly<UserInput>[] = defineInput(
      this.chartContext.settings,
      this.renderEngine.viewModel.activeCalendarNames)

    const onUpdatePreview = (previewEl: HTMLElement): void => {
      previewEl.empty()

      // const rawChartInput: RawChartInput = {
      //   eventPath: output.eventPath as string ?? undefined,
      //   eventPathSearchRecursive: output.eventPathSearchRecursive as boolean ?? undefined,
      //   calendarPath: output.calendarPath as string ?? undefined,
      //   calendarPathSearchRecursive: output.calendarPathSearchRecursive as boolean ?? undefined
      // }
      //
      // const currentFile = this.app.workspace.getActiveFile()
      // const renderer = new ChartManager(this.plugin, previewEl, rawChartInput, currentFile?.path ?? '')
      //
      // void renderer.renderGantt()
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

function defineInput(settings: SettingsContext,
                     calendarNames: string[]): UserInput[] {
  return [
    {
      type: 'string', prompt: 'Filename',
      key: 'file-name', mandatory: true,
      current: 'filename'
    },
    {
      type: 'string', prompt: 'Event name (optional)',
      key: 'event-name',
      current: 'filename'
    },
    {
      type: 'dropdown', prompt: 'Calendar',
      key: 'calendar-name',
      current: settings.rawChartInput.calendar ?? calendarNames[0] ?? settings.defaultCalendar,
      dropdownOptions: calendarNames
    }
  ]
}
