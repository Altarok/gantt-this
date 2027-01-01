import {apiVersion, App, MetadataCache, Platform, PluginManifest, TFile} from 'obsidian'
import FantasyGanttPlugin from '../main'
import {DiagnosticsContext} from './diagnostics-context'
import {SettingsContext} from './settings-context'
import {FrontmatterReader} from '../io/frontmatter-reader'
import {BasesContext, GroupedQueryResults} from './bases-context'
import TextWidthCache from '../render/text-space-cache'
import {CalendarConfig} from '../data/types/calendar-types'
import {GanttError} from '../data/model/gantt-error'
import {ChartDiagnostics, ErrorId} from '../data/types/error-types'
import {ToolbarView} from '../view/toolbar-view'
import {Popup} from '../overlay/popup'
import {FrontmatterWriter} from '../io/frontmatter-writer'
import {debug} from '../util/debug'
import {StateMachine} from '../ctrl/state-machine'
import {TimeDistanceRuler} from '../overlay/context-menu/time-diff-ruler'
import {GanttRenderEngine} from '../render/svg-drawer'
import {GanttItem} from '../data/types/event-types'
import {GregorianCalendar} from '../data/fallback-calendar'

/**
 * Each chart has 1 of these
 */
export class ChartContext {
  readonly stateMachine: StateMachine
  toolbarView?: ToolbarView
  activeTimeDiffRuler?: TimeDistanceRuler | null = null

  constructor(readonly plugin: FantasyGanttPlugin,
              private readonly chartFilePath: string,
              private readonly diagnosticsContext: DiagnosticsContext,
              private readonly settingsContext: SettingsContext,
              private readonly eventPropertyReader: FrontmatterReader,
              private readonly textWidthCache: TextWidthCache,
              private readonly basesCtx?: BasesContext) {
    debug.info(`ChartContext ** in file '${chartFilePath}'`)
    this.stateMachine = new StateMachine()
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

  get filesFilteredByBase(): GroupedQueryResults[] {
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

  get mainCalendarConfig(): CalendarConfig {
    return this.plugin.calendarConfigsCache.get(this.settings.rawChartInput.calendar ?? '')
      ?? this.plugin.calendarConfigsCache.get(this.settings.defaultCalendar)
      ?? GregorianCalendar
  }

  get frontmatterWriter(): FrontmatterWriter {
    return new FrontmatterWriter(this.plugin, this.settingsContext)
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

  /**
   * @param filePath may include header inside file
   */
  openInNewTab(filePath?: string) {
    if (filePath) this.openFile(filePath, true)
  }

  /**
   * @param filePath may include header inside file
   */
  openToTheRight(filePath?: string) {
    if (filePath) this.openFile(filePath, 'split')
  }

  /**
   * @param filePath may include header inside file
   */
  openInNewWindow(filePath?: string) {
    if (filePath) this.openFile(filePath, 'window')
  }

  private openFile(filePath: string, newLeaf: 'tab' | 'split' | 'window' | boolean) {
    try {
      void this.workspace.openLinkText(filePath, this.chartFilePath, newLeaf)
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

  createTimeDistanceRuler(renderEngine: GanttRenderEngine, ganttEvent: GanttItem, mouseEvent: MouseEvent) {
    this.activeTimeDiffRuler = new TimeDistanceRuler(renderEngine, this, ganttEvent, mouseEvent)
  }

  get isMobile(): boolean {
    return Platform.isMobile
  }

  get isDesktop(): boolean {
    return Platform.isDesktop
  }
}
