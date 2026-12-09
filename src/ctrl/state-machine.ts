export class StateMachine {
  private userIsDraggingChart = false
  private isMeasuringTimeDiff = false

  /**
   * To preserve some performance while dragging, movable icons and text do
   * not get rendered.
   */
  get doNotRenderIconsAndText(): boolean {
    return this.userIsDraggingChart
  }

  get isDragging() {
    return this.userIsDraggingChart
  }

  startDragging() {
    this.userIsDraggingChart = true
  }

  stopDragging() {
    this.userIsDraggingChart = false
  }

  startMeasuring() {
    this.isMeasuringTimeDiff = true
  }

  stopMeasuring() {
    this.isMeasuringTimeDiff = false
  }
}
