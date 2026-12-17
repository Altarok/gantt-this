/**
 * Options for string-to-date parsing.
 */
export type DateCreationOptions = {
  /** Forces usage of calendar's `input date format`. Default: false */
  forceInputFormat: boolean
  /** Forces usage of full weekday names (as opposed to short names). Default: false */
  useFullWeekdayNames: boolean
  isEstimate: boolean
  hideDays: boolean
  hideMonths: boolean
  hideWeekdays: boolean
}
