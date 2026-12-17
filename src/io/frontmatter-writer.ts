import {FrontMatterCache, TFile} from 'obsidian'
import FantasyGanttPlugin from '../main'
import {SettingsContext} from '../context/settings-context'
import {GanttItem} from '../data/types/event-types'

export class FrontmatterWriter {
  constructor(private readonly plugin: FantasyGanttPlugin,
              private readonly settings: SettingsContext) {
  }

  async changeEventGroup(ganttEvent: GanttItem, groupName?: string) {
    await this.write(ganttEvent.file, this.settings.frontMatterProperty_event_group, groupName)
  }

  async changeEventShape(ganttEvent: GanttItem, shapeName?: string) {
    await this.write(ganttEvent.file, this.settings.frontMatterProperty_event_symbol, shapeName)
  }

  async changeEventShapeColor(ganttEvent: GanttItem, hexColor?: string) {
    await this.write(ganttEvent.file, this.settings.frontMatterProperty_event_color, hexColor)
  }

  async changeEventIcon(ganttEvent: GanttItem, iconId?: string) {
    await this.write(ganttEvent.file, this.settings.frontMatterProperty_event_icon_name, iconId)
  }

  async changeEventIconColor(ganttEvent: GanttItem, hexColor?: string) {
    await this.write(ganttEvent.file, this.settings.frontMatterProperty_event_icon_color, hexColor)
  }

  private async write(file: TFile, frontmatterKey: string, value?: string) {
    await this.plugin.app.fileManager.processFrontMatter(file, (frontmatter: FrontMatterCache) => {
      if (value)
        frontmatter[frontmatterKey] = value
      else
        delete frontmatter[frontmatterKey]
    })
  }
}
