import {GanttRenderEngine} from '../render/svg-drawer'
import {ChartContext} from '../context/chart-context'
import {GanttChartModel} from '../data/model/gantt-chart-model'
import {debug} from '../util/debug'
import {resolveEventTarget} from './event-target-resolver'
import {GanttItem} from '../data/types/event-types'
import {StateMachine} from './state-machine'

export type GanttEventManager = {
  /** Unbinds all window and SVG listeners and cleans up pending animation frames */
  destroy(): void
}

/**
 * Event manager for panning, zooming, scrolling and so on.
 * Will be implemented by either a mobile version or a desktop version.
 * Shared code to be placed in here
 */
export abstract class GanttEventManagerBase implements GanttEventManager {
  /** Absolute X-coordinate of mouse pointer at start of drag */
  protected startX = 0
  protected startTranslateX = 0

  /** Absolute Y-coordinate of mouse pointer at start of drag */
  protected startDragMouseY = 0
  /** Absolute Scroll-bar position at start of drag */
  protected startDragScrollTop = 0

  /** Reference to current */
  protected rafId: number | undefined = undefined

  protected readonly viewModel: GanttChartModel
  protected chartContainer: HTMLDivElement | null
  protected activeWindow: Window | null
  /**
   * Pointer to HTML element owning the scroll bar.
   * When window is popped out, this differs from the normale container.
   */
  protected readonly scrollableContainer: HTMLElement | null

  protected constructor(protected readonly chartCtx: ChartContext,
                        protected readonly engine: GanttRenderEngine,
                        isMobile: boolean) {
    this.viewModel = engine.viewModel
    this.chartContainer = this.engine.view.chartContainer
    this.activeWindow = this.chartContainer.ownerDocument.defaultView ?? window
    this.scrollableContainer = this.engine.view.getScrollableContainer(isMobile)
  }

  /** Whether a drag or gesture interaction is currently in progress */
  protected get isDragging(): boolean {
    return this.stateMachine.isDragging
  }

  protected startDragging(): void {
    this.stateMachine.startDragging()
  }

  protected stopDragging(): void {
    this.stateMachine.stopDragging()
  }

  protected get stateMachine(): StateMachine {
    return this.chartCtx.stateMachine
  }

  /** Attaches or re-binds SVG event listeners */
  protected abstract attachListeners(): void

  protected abstract detachListeners(): void

  /**
   * Start drag interaction.
   *
   * @param x coordinate of finger or mouse pointer
   * @param y coordinate of finger or mouse pointer
   */
  protected startDragInteraction(x: number, y: number) {
    this.startDragging()
    this.startX = x
    this.startTranslateX = this.viewModel.panTranslateX

    if (this.scrollableContainer) {
      this.startDragMouseY = y
      this.startDragScrollTop = this.scrollableContainer.scrollTop
    }
  }

  /**
   * Handle ongoing drag interaction.
   *
   * @param x coordinate of finger or mouse pointer
   * @param y coordinate of finger or mouse pointer
   */
  protected handleDragInteraction(x: number, y: number) {
    debug.log(`>> handleDragInteraction - x ${x}, y ${y}`)
    const deltaX = x - this.startX
    const deltaY = y - this.startDragMouseY
    const targetTranslateX = this.startTranslateX + deltaX

    this.rafId ??= this.activeWindow?.requestAnimationFrame(() => {
      if (this.scrollableContainer) {
        this.scrollableContainer.scrollTop = this.startDragScrollTop - deltaY
      }

      this.engine.panAbsoluteX(targetTranslateX)
      this.rafId = undefined
    })
    debug.log('<< handleDragInteraction')
  }

  protected openEventFileInNewTab(target?: HTMLElement): void {
    const ganttEvent: GanttItem | undefined = resolveEventTarget(this.engine.rawData, target)
    this.chartCtx.openInNewTab(ganttEvent?.filepathWithHeader)
  }

  /**
   * Does a final 0-diff pan after dragging events to re-draw event text and icons.
   * (which do not get drawn while panning)
   */
  protected handleEndInteraction() {
    if (this.isDragging) {
      debug.log('>> handleEndInteraction')
      this.stopDragging()
      this.engine.panDiff(0)
      this.destroyAnimation()
      debug.log('<< handleEndInteraction')
    } else debug.log('<> handleEndInteraction (short)')
  }

  /**
   * Unbinds all window and SVG listeners and cleans up pending animation frames
   * Fully unhook and release all window and SVG listeners to prevent leaks
   */
  public destroy() {
    this.destroyAnimation()
    this.detachListeners()
  }

  protected get settings() {
    return this.chartCtx.settings
  }

  protected destroyAnimation(): void {
    if (this.rafId) this.activeWindow?.cancelAnimationFrame(this.rafId)
    this.rafId = undefined
  }


}
