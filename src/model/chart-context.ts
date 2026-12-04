import {apiVersion, App, FrontMatterCache, MetadataCache, PluginManifest, TFile} from 'obsidian'
import FantasyGanttPlugin from '../main'
import {DiagnosticsContext} from './diagnostics-context'
import {SettingsContext} from './settings-context'
import {FrontmatterReader} from '../io/frontmatter-reader'
import {BasesContext, GroupedQueryResults} from './bases-context'
import TextWidthCache from '../render/text-space-cache'
import {CalendarConfig} from '../types/calendar-types'
import {GanttError} from './gantt-error'
import {ChartDiagnostics, ErrorId} from '../types/error-types'
import {ToolbarView} from '../view/toolbar-view'
import {Popup} from '../util/popup'
import {GanttItem} from '../types/event-types'

/**
 * Each chart has 1 of these
 */
export class ChartContext {
  toolbarView?: ToolbarView

  constructor(readonly plugin: FantasyGanttPlugin,
              private readonly diagnosticsContext: DiagnosticsContext,
              private readonly settingsContext: SettingsContext,
              private readonly eventPropertyReader: FrontmatterReader,
              private readonly textWidthCache: TextWidthCache,
              private readonly basesCtx?: BasesContext) {
  }

  get settings(): SettingsContext {
    return this.settingsContext
  }

  get propertyReader() {
    return this.eventPropertyReader
  }

  get textCache() {
    return this.textWidthCache
  }

  get diagnostics(): DiagnosticsContext {
    return this.diagnosticsContext
  }

  get hasBasesContext(): boolean {
    return !!this.basesCtx
  }

  get bases(): BasesContext | undefined {
    return this.basesCtx
  }

  get getFilesFilteredByBase(): GroupedQueryResults[] {
    return this.basesCtx!.filterQueryResults(this.eventPropertyReader)
  }

  get pluginVersion(): string {
    return this.manifest.version
  }

  get obsidianVersion(): string {
    return apiVersion
  }

  private get manifest(): PluginManifest {
    return this.plugin.manifest
  }

  get metadataCache(): MetadataCache {
    return this.plugin.app.metadataCache
  }

  get allMarkdownFiles(): TFile[] {
    return this.plugin.app.vault.getMarkdownFiles()
  }

  get vault() {
    return this.plugin.app.vault
  }

  get workspace() {
    return this.plugin.app.workspace
  }

  get calendarCache(): Map<string, CalendarConfig> {
    return this.plugin.calendarConfigsCache
  }

  parseRawChartInput(): void {
    this.settingsContext.parseRawChartInput(this)
  }

  getUpdatedDiagnostics(): ChartDiagnostics {
    const diagnostics: DiagnosticsContext = this.diagnostics
    diagnostics.sortLogs()
    diagnostics.loadedCalendars = this.calendarCache.size
    return diagnostics
  }

  addToolBarView(tv: ToolbarView) {
    this.toolbarView = tv
  }

  addErr(error: GanttError, file?: TFile): void {
    this.diagnosticsContext.addError(error, file?.path)
    this.toolbarView?.setHasWarnings()
  }

  addLog(id: ErrorId, params?: Record<string, string | number>, file?: TFile): void {
    this.diagnosticsContext.addErrorLog(id, params, file?.path)
    this.toolbarView?.setHasWarnings()
  }

  openInNewTab(filePath?: string) {
    if (filePath) this.openFile(filePath, true)
  }

  // openInCurrentTab(filePath?: string) {
  //   if (filePath) this.openFile(filePath, false)
  // }

  openToTheRight(filePath?: string) {
    if (filePath) this.openFile(filePath, 'split')
  }

  openInNewWindow(filePath?: string) {
    if (filePath) this.openFile(filePath, 'window')
  }

  private openFile(filePath: string, newLeaf: 'tab' | 'split' | 'window' | boolean) {
    /*
     * TODO add source (empty string in next line)
     */
    try {
      void this.workspace.openLinkText(filePath, '', newLeaf)
    } catch (err) {
      Popup.nok('Failed to open file.', err)
    }
  }

  showInSystemExplorer(filePath?: string) {
    type AppWithInternal = App & {
      showInFolder(path: string): Promise<void>
    }

    if (filePath) void (this.plugin.app as AppWithInternal).showInFolder(filePath)
  }

  async changeEventShape(event: GanttItem, shapeName?: string) {

    const frontmatterKey = this.settings.frontMatterProperty_event_symbol

    await this.plugin.app.fileManager.processFrontMatter(event.file, (frontmatter: FrontMatterCache) => {
      if (shapeName) frontmatter[frontmatterKey] = shapeName
      else delete frontmatter[frontmatterKey]
    })

  }

  async changeEventGroup(event: GanttItem, groupName?: string) {

    const frontmatterKey = this.settings.frontMatterProperty_event_group

    await this.plugin.app.fileManager.processFrontMatter(event.file, (frontmatter: FrontMatterCache) => {
      if (groupName) frontmatter[frontmatterKey] = groupName
      else delete frontmatter[frontmatterKey]
    })
  }

  async changeEventIcon(event: GanttItem, iconId?: string) {

    const frontmatterKey = this.settings.frontMatterProperty_event_icon_name

    await this.plugin.app.fileManager.processFrontMatter(event.file, (frontmatter: FrontMatterCache) => {
      if (iconId) frontmatter[frontmatterKey] = iconId
      else delete frontmatter[frontmatterKey]
    })
  }

  async changeEventIconColor(event: GanttItem, hexColor?: string) {

    const frontmatterKey = this.settings.frontMatterProperty_event_icon_color

    await this.plugin.app.fileManager.processFrontMatter(event.file, (frontmatter: FrontMatterCache) => {
      if (hexColor) frontmatter[frontmatterKey] = hexColor
      else delete frontmatter[frontmatterKey]
    })
  }

}
