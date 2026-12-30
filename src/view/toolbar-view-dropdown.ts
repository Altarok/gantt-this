import {Menu} from 'obsidian'
import {RedrawOption} from '../context/redraw-options'
import {debug} from '../util/debug'

export class ChartDropdownMenu extends Menu {
  /**
   * @param refreshChartCallback see gantt-chart-manager
   * @param drawContent
   */
  constructor(private readonly refreshChartCallback: (r: RedrawOption) => Promise<void>,
              private readonly drawContent: (menu: ChartDropdownMenu) => void) {
    super()
    this.drawContent(this)
    debug.log('Open dropdown')
  }

  addSettingRow(title: string, getValue: () => boolean,
                onChange: (b: boolean) => void,
                redraw: RedrawOption = RedrawOption.None): this {
    debug.log(`Add dropdown option: ${title} = ${getValue()}`)
    this.addItem((item) => {
      item.setTitle(title)
        .setChecked(getValue())
        .onClick((_e) => {
          const next = !getValue()
          debug.log(`Set dropdown option: ${title} -> ${next}`)
          onChange(next)
          void this.refreshChartCallback(redraw)
        })
    })
    return this
  }

  addResetCallbackRow(callback: () => void) {
    this.addItem((item) => {
      item.setTitle('Restore defaults').onClick(() => {
        callback()
        void this.refreshChartCallback(RedrawOption.ManualReload)
      })
    })
    return this
  }

  addFootnoteRow(text: string) {
    this.addItem((item) => {
      item.setTitle(text).setDisabled(true)
    })
    return this
  }

}
