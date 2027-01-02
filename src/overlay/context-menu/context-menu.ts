import {Menu, MenuItem} from 'obsidian'
import FantasyGanttPlugin from '../../main'
import {Popup} from '../popup'
import {GanttRenderEngine} from '../../render/svg-drawer'
import {ChartContext} from '../../context/chart-context'
import {resolveEventTarget} from '../../ctrl/event-target-resolver'
import {GanttItem} from '../../data/types/event-types'
import {IconPickerModal, IconPickerModalOptions} from './icon-picker-modal'
import {getAvailableIconIds} from './icon-id-provider'
import {openColorPicker} from './color-picker'
import {DateFormatter} from '../../data/parser/date-to-string-parser'
import {Point} from '../../data/types/types'
import {FileCreationModal} from '../file-creation-modal'

type MenuItemWithSubmenu = MenuItem & {
  setSubmenu?: () => Menu
}

/**
 * #Right-click #rightclick menu
 *
 * Potential extensions for the future.
 *
 * This is an Obsidian context menu, which uses the Lucide icon set.
 * Add link: link
 * Add external link: external-link
 * Edit link: text-cursor-input
 * Paragraph: pilcrow
 * Insert: list-plus
 * Cut: scissors
 * Copy: copy
 * Paste: clipboard-check
 * Paste as plain text: clipboard-type
 * Select all: box-select (renamed square-dashed in newer Lucide versions)
 * Copy path: clipboard
 * Rename...: edit-3 (renamed pen-line in newer Lucide versions)
 * Move file to...: folder-tree
 * Bookmark...: bookmark
 * Rename this heading...: edit-3 (pen-line)
 * Bookmark this heading...: bookmark
 * Extract this heading...: git-fork
 * Change icon: hash
 * Open in default app: arrow-up-right
 * Show in system explorer: arrow-up-right
 * Reveal file in navigation: folder
 * (Note: The submenu arrows on the right use chevron-right.)
 */
export class ContextMenuBuilder {
  constructor(readonly plugin: FantasyGanttPlugin,
              readonly renderEngine: GanttRenderEngine,
              readonly chartContext: ChartContext) {
  }

  private get view() {
    return this.renderEngine.view
  }

  private get viewModel() {
    return this.renderEngine.viewModel
  }

  build() {
    this.view.chartContainer.addEventListener('contextmenu', (event: MouseEvent) => {
      event.preventDefault() // prevents standard browser context menu

      const menu = new Menu()

      const target = event.target as HTMLElement
      const ganttEvent: GanttItem | undefined = resolveEventTarget(this.renderEngine.rawData, target, {allowEra: true})
      if (ganttEvent?.filepath) {

        const renderedSomething = this.addHeaderItem_EventDate(menu, ganttEvent, event)
        if (renderedSomething) this.addSeparator(menu)

        this.addMenuItem_ChangeGroup(menu, ganttEvent)
        this.addMenuItem_ChangeShape(menu, ganttEvent, event.x, event.y)
        this.addMenuItem_ChangeIcon(menu, ganttEvent, event.x, event.y)
        this.addSeparator(menu)

        this.addMenuItem_OpenInNewTab(menu, ganttEvent.filepathWithHeader)
        this.addMenuItem_OpenToTheRight(menu, ganttEvent.filepathWithHeader)
        this.addMenuItem_OpenInNewWindow(menu, ganttEvent.filepathWithHeader)
        this.addMenuItem_ShowInSystemExplorer(menu, ganttEvent.filepath)
        this.addSeparator(menu)

      } else {
        this.tryToAddCreateEventButton(menu, event)
        this.addSeparator(menu)
      }

      this.addCopySvgAsPngMenuItem(menu)

      menu.showAtPosition({x: event.clientX, y: event.clientY})
    })
  }

  private addHeaderItem_EventDate(menu: Menu,
                                  ganttEvent: GanttItem,
                                  mouseEvent: MouseEvent): boolean {

    const calConfig = this.chartContext.calendarCache.get(ganttEvent.calendarId)
    if (!calConfig) return false

    const formattedStartDate = DateFormatter.forContextMenu(ganttEvent, calConfig, 'start')
    if (!formattedStartDate) return false

    if (ganttEvent.isTimeSpan) {
      const formattedEndDate = DateFormatter.forContextMenu(ganttEvent, calConfig, 'end')
      menu.addItem(item => item.setIcon('calendar-arrow-down').setTitle(formattedStartDate).setDisabled(true))
      menu.addItem(item => item.setIcon('calendar-arrow-up').setTitle(formattedEndDate).setDisabled(true))
    } else {
      menu.addItem(item => item.setIcon('calendar').setTitle(formattedStartDate).setDisabled(true))
    }

    if (this.chartContext.isDesktop)
      menu.addItem(item => item.setIcon('ruler').setTitle('Measure time distance').onClick(() => {
        this.chartContext.stateMachine.startMeasuring()
        this.chartContext.createTimeDistanceRuler(this.renderEngine, ganttEvent, mouseEvent)
      }))

    return true
  }

  /** Context menu option: Copy current view port of SVG to clipboard as PNG */
  private addCopySvgAsPngMenuItem(menu: Menu) {
    menu.addItem((item) =>
      item.setIcon('images').setTitle('Copy chart image to clipboard').onClick(
        () => {
          try {
            /* Get the raw XML string from your actual generated SVG element */
            const svgData = combineSvgsToData(this.view.calendarSvg, this.view.eventSvg)

            /* Create a hidden canvas element wrapper to convert vector to pixel raster data */
            const canvas: HTMLCanvasElement = window.createEl('canvas')
            const ctx = canvas.getContext('2d')
            if (!ctx) return

            /* Standard boundaries based on your active dimensions */
            const dimensions0 = this.view.eventSvg.getBoundingClientRect()
            const dimensions1 = this.view.calendarSvg.getBoundingClientRect()
            canvas.width = dimensions0.width
            canvas.height = dimensions0.height + dimensions1.height

            /* Set up a modern blob image conversion pipeline */
            const img = new window.Image()
            const svgBlob = new Blob([svgData], {type: 'image/svg+xml;charset=utf-8'})
            const url = URL.createObjectURL(svgBlob)


            img.onload = () => {
              // try {
              ctx.drawImage(img, 0, 0)
              URL.revokeObjectURL(url)

              /* Extract standard PNG image blob from canvas cache data without a leaking promise */
              canvas.toBlob((pngBlob) => {
                if (!pngBlob) {
                  Popup.nok('Copy failed', new Error('Failed to export PNG blob'))
                  return
                }
                void copyImageToClipboard(pngBlob)
              }, 'image/png')

              // } catch (err) {
              //   Popup.nok('Copy failed', err)
              // } finally {
              //   URL.revokeObjectURL(url)
              // }
            }

            img.src = url
          } catch (err) {
            Popup.nok('Copy failed', err)
          }
        })
    )
  }

  /** Menu option: Open in new tab */
  private addMenuItem_OpenInNewTab(menu: Menu, ganttEventFilePath: string) {
    menu.addItem(item => item.setIcon('file-plus')
      .setTitle('Open in new tab')
      .onClick(() => this.chartContext.openInNewTab(ganttEventFilePath))
    )
  }

  /** Menu item: Open file in a split view to the right */
  private addMenuItem_OpenToTheRight(menu: Menu, ganttEventFilePath: string) {
    menu.addItem(item => item.setIcon('separator-vertical')
      .setTitle('Open to the right')
      .onClick(() => this.chartContext.openToTheRight(ganttEventFilePath))
    )
  }

  /** Menu item: Open file in a new window */
  private addMenuItem_OpenInNewWindow(menu: Menu, ganttEventFilePath: string) {
    menu.addItem(item => item.setIcon('picture-in-picture-2')
      .setTitle('Open in new window')
      .onClick(() => this.chartContext.openInNewWindow(ganttEventFilePath))
    )
  }

  /** Menu item: Change group of event */
  private addMenuItem_ChangeGroup(menu: Menu, ganttEvent: GanttItem) {
    if (this.chartContext.hasBasesContext && this.chartContext.bases?.areQueryResultsGrouped()) return

    menu.addItem(item => {
      item.setIcon('timeline').setTitle('Group')
      const submenu = (item as MenuItemWithSubmenu).setSubmenu?.()
      if (!submenu) return

      const currentGroupConfigs = this.viewModel.distinctGroupConfigs

      for (const group of currentGroupConfigs) {
        submenu.addItem(subItem => subItem.setTitle(group.id)
          .setChecked(group.id === ganttEvent.fmGroup)
          .onClick(() => this.frontmatterWriter.changeEventGroup(ganttEvent, group.id)))
      }
      submenu.addSeparator()
      submenu.addItem(subItem => subItem.setIcon('x')
        .setTitle('Remove')
        .onClick(() => this.frontmatterWriter.changeEventGroup(ganttEvent)))
    })
  }

  /** Menu item: Change shape of event */
  private addMenuItem_ChangeShape(menu: Menu,
                                  ganttEvent: GanttItem,
                                  x: number, y: number) {

    const shapedAndIcons: Record<string, string> = ganttEvent.isTimeSpan
      ? {bar: 'lucide-chart-bar', era: 'lucide-chart-bar-big'}
      : {
        point: 'circle',
        triangle: 'triangle',
        box: 'square',
        diamond: 'diamond',
        pentagon: 'pentagon',
        hexagon: 'hexagon',
        octagon: 'octagon',
        star: 'star',
        'vertical-line': 'tally-1'
      }

    const menuIcon = shapedAndIcons[ganttEvent.displayType] ?? 'diamond'

    menu.addItem((item) => {

      item.setIcon( /* 'shapes' */  menuIcon).setTitle('Shape')
      const submenu = (item as MenuItemWithSubmenu).setSubmenu?.()
      if (!submenu) return

      Object.keys(shapedAndIcons).forEach(key => {
        submenu.addItem(subItem => subItem.setIcon(shapedAndIcons[key] ?? '')
          .setTitle(key)
          .setChecked(key === ganttEvent.displayType)
          .onClick(() => this.frontmatterWriter.changeEventShape(ganttEvent, key)))
      })

      submenu.addSeparator()
      submenu.addItem(subItem => subItem.setIcon('palette')
        .setTitle('Color')
        .onClick(() => openColorPicker(ganttEvent.svgIconColor,
          (hexColor?: string) => void this.frontmatterWriter.changeEventShapeColor(ganttEvent, hexColor), x, y)
        )
      )
      submenu.addItem(subItem => subItem.setIcon('x')
        .setTitle('Remove')
        .onClick(() => this.frontmatterWriter.changeEventShape(ganttEvent)))
    })
  }


  /** Menu item: Change icon of event */
  private addMenuItem_ChangeIcon(menu: Menu,
                                 ganttEvent: GanttItem,
                                 x: number, y: number) {

    menu.addItem((item) => {

      item.setIcon('smile-plus').setTitle('Icon')
      const submenu = (item as MenuItemWithSubmenu).setSubmenu?.()
      if (!submenu) return

      submenu.addItem(subItem => subItem.setIcon('pencil')
        .setTitle('Icon')
        .onClick(() => {
          const iconPickerOptions: IconPickerModalOptions = {
            iconIds: getAvailableIconIds(),
            initialValue: ganttEvent.svgIconID,
            onSelect: (iconId: string) => void this.frontmatterWriter.changeEventIcon(ganttEvent, iconId)
          }
          new IconPickerModal(this.plugin.app, iconPickerOptions).open()
        }))
      submenu.addSeparator()
      submenu.addItem(subItem => subItem.setIcon('palette')
        .setTitle('Color')
        .onClick(() => openColorPicker(ganttEvent.svgIconColor,
          (hexColor?: string) => void this.frontmatterWriter.changeEventIconColor(ganttEvent, hexColor), x, y)
        )
      )
      submenu.addItem(subItem => subItem.setIcon('x')
        .setTitle('Remove')
        .onClick(() => this.frontmatterWriter.changeEventIcon(ganttEvent)))
    })
  }

  /** Menu item: Open file in a new window */
  private addMenuItem_ShowInSystemExplorer(menu: Menu, ganttEventFilePath: string) {
    menu.addItem(item => item.setIcon('arrow-up-right')
      .setTitle('Show in system explorer')
      .onClick(() => this.chartContext.showInSystemExplorer(ganttEventFilePath))
    )
  }

  private tryToAddCreateEventButton(menu: Menu, mouseEvent: MouseEvent) {
    const rect = this.renderEngine.view.eventSvg.getBoundingClientRect()
    const svgPoint: Point = {x: mouseEvent.clientX - rect.left, y: mouseEvent.clientY - rect.top}
    const dayFromPosition = this.renderEngine.getDayFromPosition(svgPoint.x)
    const calConfig = this.chartContext.mainCalendarConfig
    const dateFromPosition = DateFormatter.forAxis(dayFromPosition, calConfig)
    const groupFromPosition = this.renderEngine.getGroupFromPosition(svgPoint.y)
      ?? this.chartContext.settings.defaultGroup
    menu.addItem(item => item.setIcon('calendar')
      .setTitle(`Right-clicked day: ${dateFromPosition} (${dayFromPosition})`)
      .setDisabled(true))
    menu.addItem(item => item.setIcon('calendar')
      .setTitle(`Right-clicked group: ${groupFromPosition}`)
      .setDisabled(true))
    menu.addItem(item => item.setIcon('calendar')
      .setTitle(`Calendars: ${String(this.renderEngine.viewModel.activeCalendarNames)}`)
      .setDisabled(true))

    menu.addItem(item => item.setIcon('file-plus-corner')
      .setTitle(`Create event`)
      .onClick(() => new FileCreationModal(this.plugin, this.renderEngine, this.chartContext,
        dayFromPosition, groupFromPosition).open()))
  }

  private addSeparator(menu: Menu) {
    menu.addSeparator()
  }

  private get frontmatterWriter() {
    return this.chartContext.frontmatterWriter
  }

}


async function copyImageToClipboard(pngBlob: Blob) {
  try {
    await window.navigator.clipboard.write([
      new ClipboardItem({'image/png': pngBlob})
    ])
    Popup.ok('Image copied to clipboard.')
  } catch (err) {
    Popup.nok('Clipboard write failed', err)
  }
}

function combineSvgsToData(axisSvg: SVGSVGElement, itemsSvg: SVGSVGElement): string {
  const svgNs = 'http://www.w3.org/2000/svg'
  const axisRect = axisSvg.getBoundingClientRect()
  const itemsRect = itemsSvg.getBoundingClientRect()


  const totalWidth = Math.max(axisRect.right, itemsRect.right)
  const totalHeight = axisRect.bottom + itemsRect.bottom

  const combined = window.document.createElementNS(svgNs, 'svg')
  combined.setAttribute('xmlns', svgNs)
  combined.setAttribute('width', String(totalWidth))
  combined.setAttribute('height', String(totalHeight))
  combined.setAttribute('viewBox', `0 0 ${totalWidth} ${totalHeight}`)
  combined.setAttribute('overflow', 'hidden')

  const defs = window.document.createElementNS(svgNs, 'defs')
  const clipPath = window.document.createElementNS(svgNs, 'clipPath')
  clipPath.setAttribute('id', 'export-clip')


  /* Add CSS */
  const exportCss = createCss(itemsSvg /* , axisSvg */)
  const styleEl = window.document.createElementNS(svgNs, 'style')
  styleEl.textContent = exportCss
  defs.appendChild(styleEl)

  const clipRect = window.document.createElementNS(svgNs, 'rect')
  clipRect.setAttribute('x', '0')
  clipRect.setAttribute('y', '0')
  clipRect.setAttribute('width', String(totalWidth))
  clipRect.setAttribute('height', String(totalHeight))
  clipPath.appendChild(clipRect)
  defs.appendChild(clipPath)
  combined.appendChild(defs)

  const clippedRoot = window.document.createElementNS(svgNs, 'g')
  clippedRoot.setAttribute('clip-path', 'url(#export-clip)')
  combined.appendChild(clippedRoot)

  const bgRect = window.document.createElementNS(svgNs, 'rect')
  bgRect.setAttribute('class', 'gt-export-bg')
  bgRect.setAttribute('x', '0')
  bgRect.setAttribute('y', '0')
  bgRect.setAttribute('width', String(totalWidth))
  bgRect.setAttribute('height', String(totalHeight))
  clippedRoot.appendChild(bgRect)

  const appendPart = (source: SVGSVGElement, dx: number, dy: number) => {
    const clone = source.cloneNode(true) as SVGSVGElement

    const group = window.document.createElementNS(svgNs, 'g')
    group.setAttribute('transform', `translate(${dx}, ${dy})`)

    while (clone.firstChild) {
      group.appendChild(clone.firstChild)
    }
    clippedRoot.appendChild(group)
  }

  appendPart(itemsSvg, 0, 0)
  appendPart(axisSvg, 0, itemsRect.height)

  return new XMLSerializer().serializeToString(combined)
}

function readCssVar(computed: CSSStyleDeclaration, name: string, fallback: string): string {
  return computed.getPropertyValue(name).trim() || fallback
}

function createCss(itemsSvg: SVGSVGElement /*, axisSvg: SVGSVGElement */) {
  const computed: CSSStyleDeclaration = window.getComputedStyle(itemsSvg.parentElement ?? itemsSvg)

  const bgPrimary = readCssVar(computed, '--background-primary', '#1e1e1e')
  const bgSecondary = readCssVar(computed, '--background-secondary', '#262626')
  const textNormal = readCssVar(computed, '--text-normal', '#dcddde')
  const textMuted = readCssVar(computed, '--text-muted', '#9da3aa')
  const textAccent = readCssVar(computed, '--text-accent', '#7f6df2')
  const borderColor = readCssVar(computed, '--background-modifier-border', '#3f3f3f')

  const fontFamily = computed.fontFamily || 'sans-serif'
  const isLightTheme = window.document.body.classList.contains('theme-light')

  return `
    svg { font-family: ${fontFamily}; color: ${textNormal}; }
    .gt-prevent-user-interactions { pointer-events: none; user-select: none; }
    .gt-export-bg { fill: ${bgPrimary}; }
    .gt-axis-gridline { stroke: ${borderColor}; stroke-width: 1; stroke-dasharray: 4 4; opacity: 0.4; }
    .gt-axis-label-badge { rx: 8px; ry: 8px; fill: ${textAccent}; opacity: 1; }
    .gt-axis-label { fill: ${borderColor}; font-size: 9px; font-weight: bold; text-transform: uppercase; }
    .gt-axis-text { text-anchor: middle; font-size: 11px; font-weight: 500; fill: ${textNormal}; }
    .gt-axis-tick-minor { stroke: ${textMuted}; stroke-width: 1; opacity: 0.7; }
    .gt-group-row-even { fill: ${bgSecondary}; opacity: 0.3; }
    .gt-group-row-odd { fill: ${bgSecondary}; opacity: 0.05; }
    .gt-group-text { fill: ${textAccent}; font-size: 10px; font-weight: 600; letter-spacing: 1px; }
    .gt-group-badge { rx: 9px; ry: 9px; fill: ${borderColor}; opacity: 0.6; }
    .gt-layers-eras { fill-opacity: 0.15; stroke-opacity: 1; }
    .gt-layers-repeaters { fill-opacity: 0.25; stroke-opacity: 0.5; }
    .gt-item.timespan.bar, .gt-item.timestamp.box { rx: 2px; ry: 2px; }
    .gt-item.timespan.bar { stroke: ${textMuted}; stroke-width: 1px; }
    .gt-item.text-timestamp, .gt-item.text-bar, .gt-item.text-era { font-size: 14px; dominant-baseline: middle; }
    .gt-item.text-bar { fill: ${isLightTheme ? '#000000' : '#ffffff'}; }
    .gt-item.text-era { fill: ${isLightTheme ? '#ffffff' : '#000000'}; }
    .gt-item.text-timestamp { fill: ${textNormal}; }
    .gt-moon-phases { opacity: 0.8; stroke-width: 1; stroke-linecap: round; stroke-linejoin: round; }
    .gt-calendar-reign-title { font-size: 11px; font-weight: 600; opacity: 0.85; }
  `
}


