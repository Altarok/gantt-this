/**
 * @fileoverview YAML-serializable type definitions for a custom calendar rhythm and rules engine.
 *
 * Supports arbitrary leap-year rules, lunar/astronomical cycles, intercalary days/months,
 * weekday independence, conflict resolution, presets, and dry-run previews.
 *
 * @example
 * ```yaml
 * version: 1
 * baseUnit: day
 * weekday:
 *   length: 7
 *   independentOfIntercalary: true
 * conflictStrategy: override
 * rules:
 *   - id: gregorian-leap
 *     label: Gregorian Leap Year
 *     anchor:
 *       at: 0
 *       unit: year
 *     condition:
 *       kind: modulo
 *       clause:
 *         every: 4
 *         unit: year
 *         except:
 *           - every: 100
 *             unit: year
 *             except:
 *               - every: 400
 *                 unit: year
 *     effect:
 *       kind: leap-day
 *       count: 1
 *       placement: end-of-month
 *       targetMonth: 2
 *       countsTowardMonthDays: true
 *       countsTowardYearDays: true
 * ```
 */

/**
 * Fundamental units supported by the rhythm engine for anchors, intervals, and conversions.
 */
export type TimeUnit = 'tick' | 'second' | 'day' | 'month' | 'year'

/**
 * Explicit conversion ratios between {@link TimeUnit} values when the engine's
 * {@link CalendarRhythmConfig.baseUnit} is finer or coarser than rule units.
 *
 * @example
 * ```yaml
 * units:
 *   ticksPerSecond: 20
 *   secondsPerDay: 86400
 *   daysPerMonth: 30
 *   monthsPerYear: 12
 * ```
 */
export type UnitConversionSpec = {
  /** Number of ticks in one second (when `baseUnit` is `'tick'`). */
  ticksPerSecond?: number
  /** Number of seconds in one day (when `baseUnit` is `'tick'` or `'second'`). */
  secondsPerDay?: number
  /** Nominal days per month when a calendar uses fixed-length months. */
  daysPerMonth?: number
  /** Nominal months per year when evaluating year-level rules. */
  monthsPerYear?: number
}

/**
 * Deterministic epoch / day-zero reference point from which a cycle is measured.
 * Supports both positive (post-epoch) and negative (pre-epoch / historical) offsets.
 *
 * @example
 * ```yaml
 * anchor:
 *   at: 1
 *   unit: year
 *   offset: 0
 *   direction: bidirectional
 * ```
 */
export type AnchorSpec = {
  /**
   * Epoch value in the specified {@link unit} (e.g., `0` for day 0, or `1` for year 1).
   * Signed integers allow historical dates prior to the epoch.
   */
  at: number
  /** Unit in which {@link at} and {@link offset} are expressed. */
  unit: TimeUnit
  /**
   * Optional shift inside the period before evaluating modulo or phase position.
   * For example, `offset: 14` shifts a 28-day cycle so the trigger lands on day 15.
   */
  offset?: number
  /**
   * Whether the rule applies only forward from {@link at} or in both directions
   * (supporting negative / pre-epoch dates). Defaults to `'bidirectional'`.
   */
  direction?: 'bidirectional' | 'forward-only'
}

/**
 * Recursive periodic condition supporting fixed intervals, phase shifts, and
 * arbitrary exception chains ("every A, except every B, unless every C").
 *
 * @example
 * ```yaml
 * # Gregorian leap rule: every 4 years, except every 100, unless every 400
 * every: 4
 * unit: year
 * offset: 0
 * except:
 *   - every: 100
 *     unit: year
 *     except:
 *       - every: 400
 *         unit: year
 * ```
 */
export type ModuloClause = {
  /** Period length in {@link unit} (must be > 0). */
  every: number
  /** Calendar unit on which the modulo check operates. */
  unit: TimeUnit
  /**
   * Remainder / phase shift within the period (`0 <= offset < every`).
   * Defaults to `0`.
   */
  offset?: number
  /**
   * Nested override clauses. When any child clause matches, this parent match is
   * negated—unless a deeper nested `except` re-enables it.
   */
  except?: ModuloClause[]
}

/**
 * Exact or fractional period length for astronomical and non-integer cycles
 * (e.g., a 29.53059-day synodic lunar month or a 365.2422-day tropical year).
 *
 * @example
 * ```yaml
 * # Exact rational cycle: 29 + 451/850 days
 * kind: rational
 * numerator: 25101
 * denominator: 850
 * rounding: floor
 * ```
 */
export type CycleLengthSpec =
  | {
  kind: 'integer'
  /** Whole number of base units per cycle. */
  length: number
}
  | {
  kind: 'rational'
  /** Numerator of exact cycle length in base units (avoids floating-point drift). */
  numerator: number
  /** Denominator of exact cycle length in base units (must be > 0). */
  denominator: number
  /** How fractional cycle boundaries snap to discrete base units. */
  rounding?: 'floor' | 'round' | 'ceil'
}
  | {
  kind: 'decimal'
  /** Floating-point cycle length in base units (e.g., `29.53059`). */
  length: number
  /** How fractional cycle boundaries snap to discrete base units. */
  rounding?: 'floor' | 'round' | 'ceil'
}

/**
 * Controls whether a cycle's fractional remainder carries forward indefinitely
 * or resets at a calendar boundary.
 *
 * - `'accumulate'`: Continuous astronomical phase (never resets).
 * - `'reset-on-year'`: Phase resets to `0` at the start of every calendar year.
 * - `'reset-on-month'`: Phase resets to `0` at the start of every calendar month.
 */
export type DriftPolicy = 'accumulate' | 'reset-on-year' | 'reset-on-month'

/**
 * Maps a normalized `[start, end)` sub-interval of a continuous cycle `[0, 1)`
 * to a named state (e.g., moon phase or season).
 *
 * @example
 * ```yaml
 * buckets:
 *   - name: New Moon
 *     start: 0.0
 *     end: 0.125
 *   - name: Waxing
 *     start: 0.125
 *     end: 0.5
 *   - name: Full Moon
 *     start: 0.5
 *     end: 0.625
 *   - name: Waning
 *     start: 0.625
 *     end: 1.0
 * ```
 */
export type PhaseBucket = {
  /** Human-readable phase label (e.g., `'Full Moon'`, `'Waning Gibbous'`). */
  name: string
  /** Inclusive normalized start position in `[0, 1)`. */
  start: number
  /** Exclusive normalized end position in `(0, 1]`. */
  end: number
}

/**
 * Composable condition node evaluated against a candidate date/unit.
 * Supports combining multiple primitives via `'all'`, `'any'`, or `'not'`
 * instead of requiring a custom string expression DSL.
 *
 * @example
 * ```yaml
 * # Trigger only when BOTH a 28-day cycle and a 4-year cycle align
 * kind: all
 * conditions:
 *   - kind: modulo
 *     clause:
 *       every: 28
 *       unit: day
 *   - kind: modulo
 *     clause:
 *       every: 4
 *       unit: year
 * ```
 */
export type RuleCondition =
  | {
  kind: 'modulo'
  clause: ModuloClause
}
  | {
  kind: 'continuous-cycle'
  length: CycleLengthSpec
}
  | {
  kind: 'all'
  /** All child conditions must match (logical AND). */
  conditions: RuleCondition[]
}
  | {
  kind: 'any'
  /** At least one child condition must match (logical OR). */
  conditions: RuleCondition[]
}
  | {
  kind: 'not'
  /** Negates the child condition (logical NOT). */
  condition: RuleCondition
}

/**
 * Action applied when a {@link RhythmRule} matches a date.
 *
 * @example
 * ```yaml
 * # Intercalary festival day inserted after month 12 that pauses weekday progression
 * kind: leap-day
 * count: 1
 * placement: intercalary
 * afterMonth: 12
 * label: Midwinter Festival
 * countsTowardMonthDays: false
 * countsTowardYearDays: true
 * advancesWeekday: false
 * ```
 */
export type RuleEffect =
  | {
  kind: 'leap-day'
  /** Number of extra days inserted (typically `1`). */
  count: number
  /** Where the inserted day(s) appear in the calendar structure. */
  placement: 'end-of-year' | 'end-of-month' | 'intercalary'
  /** 1-based month index for `'end-of-month'` or `'intercalary'` placement. */
  targetMonth?: number
  /** Optional display name for the intercalary/leap day (e.g., `'Leap Day'`). */
  label?: string
  /** Whether inserted day(s) increment the month's numbered day count. */
  countsTowardMonthDays?: boolean
  /** Whether inserted day(s) increment the year's numbered day count. */
  countsTowardYearDays?: boolean
  /**
   * Overrides {@link WeekdayConfig.independentOfIntercalary} for this specific day.
   * When `false`, the weekday sequence pauses during this intercalary day.
   */
  advancesWeekday?: boolean
}
  | {
  kind: 'leap-month'
  /** Number of extra months inserted (typically `1`). */
  count: number
  /** 1-based month index after which the leap month is inserted (`0` = before month 1). */
  afterMonth: number
  /** Optional display name for the inserted month (e.g., `'Undecimber'`). */
  label?: string
  /** Length in days of the inserted month. */
  daysInMonth: number
}
  | {
  kind: 'phase'
  /** Ordered list of normalized `[0, 1)` buckets covering the cycle. */
  buckets: PhaseBucket[]
}
  | {
  kind: 'tag'
  /** Arbitrary metadata key emitted on matching dates (e.g., `'eclipse'`, `'tide'`). */
  key: string
  /** Optional value associated with the tag. */
  value?: string | number | boolean
}

/**
 * Built-in preset identifiers that users can reference in YAML and optionally override
 * without writing full modulo trees from scratch.
 *
 * @example
 * ```yaml
 * preset: gregorian-leap
 * overrides:
 *   anchor:
 *     at: 2000
 *     unit: year
 * ```
 */
export type BuiltInPresetId =
  | 'simple-quadrennial-leap'
  | 'gregorian-leap'
  | 'synodic-lunar-29-53'
  | 'fixed-28-day-lunar'
  | 'metonic-19-year-leap-month'

/**
 * A single rhythm, leap, or astronomical cycle rule defined by the user.
 */
export type RhythmRule = {
  /** Unique identifier within {@link CalendarRhythmConfig.rules}. */
  id: string
  /** Optional human-readable title shown in previews and diagnostics. */
  label?: string
  /** Optional preset template whose defaults are merged beneath explicit fields. */
  preset?: BuiltInPresetId
  /** Epoch / day-zero anchor for this rule. */
  anchor: AnchorSpec
  /**
   * Evaluation priority when {@link CalendarRhythmConfig.conflictStrategy} is `'override'`.
   * Higher numbers take precedence over lower numbers. Defaults to `0`.
   */
  priority?: number
  /** Fractional drift handling policy. Defaults to `'accumulate'`. */
  drift?: DriftPolicy
  /** Condition tree determining when this rule fires or how phase is computed. */
  condition: RuleCondition
  /** Calendar or metadata effect produced by this rule. */
  effect: RuleEffect
}

/**
 * Configuration governing weekday / named-day progression.
 * Keeps weekday cycles decoupled from month/year lengths unless explicitly configured.
 *
 * @example
 * ```yaml
 * weekday:
 *   length: 7
 *   names: [Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday]
 *   epochWeekdayIndex: 0
 *   independentOfIntercalary: true
 * ```
 */
export type WeekdayConfig = {
  /** Number of days in a week (e.g., `7`, or `10` for a ten-day tenday). */
  length: number
  /** Optional ordered weekday names matching `0 .. length - 1`. */
  names?: string[]
  /** 0-based weekday index at the calendar epoch (`baseUnit = 0`). */
  epochWeekdayIndex?: number
  /**
   * When `true` (default), weekdays advance continuously through intercalary days.
   * When `false`, intercalary days do not advance the weekday counter.
   */
  independentOfIntercalary?: boolean
  /**
   * Optional boundary where the weekday cycle resets to `0` (e.g., `'year'` for
   * calendars where every year starts on weekday 0).
   */
  resetOn?: 'never' | 'month' | 'year'
}

/**
 * Strategy applied when multiple rules target the same date or effect slot.
 *
 * - `'override'`: Highest {@link RhythmRule.priority} wins (ties broken by array order).
 * - `'stack'`: All matching effects apply together (e.g., additive leap days or multiple tags).
 * - `'error'`: Engine throws a validation/evaluation conflict error.
 */
export type ConflictStrategy = 'override' | 'stack' | 'error'

/**
 * Top-level YAML configuration for a custom calendar rhythm engine.
 *
 * @example
 * ```yaml
 * version: 1
 * baseUnit: day
 * weekday:
 *   length: 7
 *   independentOfIntercalary: true
 * conflictStrategy: override
 * rules:
 *   - id: moon-cycle
 *     label: Synodic Moon
 *     anchor:
 *       at: 0
 *       unit: day
 *     condition:
 *       kind: continuous-cycle
 *       length:
 *         kind: decimal
 *         length: 29.53059
 *     effect:
 *       kind: phase
 *       buckets:
 *         - { name: New Moon, start: 0.0, end: 0.125 }
 *         - { name: Waxing, start: 0.125, end: 0.5 }
 *         - { name: Full Moon, start: 0.5, end: 0.625 }
 *         - { name: Waning, start: 0.625, end: 1.0 }
 * ```
 */
export type CalendarRhythmConfig = {
  /** Schema version for forward-compatible YAML migrations. */
  version: 1
  /** Native counting unit of the engine timeline. */
  baseUnit: TimeUnit
  /** Conversion factors required if rules reference units other than {@link baseUnit}. */
  units?: UnitConversionSpec
  /** Optional weekday progression rules. */
  weekday?: WeekdayConfig
  /** How simultaneous rule matches are resolved. Defaults to `'override'`. */
  conflictStrategy?: ConflictStrategy
  /** Ordered list of rhythm, leap, and cycle rules. */
  rules: RhythmRule[]
}

/**
 * Evaluated state of a single date returned by single-date queries, range scans,
 * next-occurrence lookups, and dry-run previews.
 */
export type EvaluatedDateState = {
  /** Position on the engine's native {@link CalendarRhythmConfig.baseUnit} timeline. */
  timelinePosition: number
  /** 0-based weekday index (if {@link CalendarRhythmConfig.weekday} is configured). */
  weekdayIndex?: number
  /** Resolved weekday name (if {@link WeekdayConfig.names} is configured). */
  weekdayName?: string
  /** Whether this date is an inserted intercalary/leap day. */
  isIntercalary: boolean
  /** Optional intercalary label from the matching rule effect. */
  intercalaryLabel?: string
  /** Active named phase per rule ID (for `'phase'` effects). */
  phases: Record<string, { bucket: string, normalizedPosition: number }>
  /** Emitted tags per rule ID (for `'tag'` effects). */
  tags: Record<string, string | number | boolean>
  /** IDs of all rules that matched on this date. */
  matchedRuleIds: string[]
}

/**
 * Query modes supported by the rhythm engine for inspection, scheduling, and dry-run previews.
 *
 * @example
 * ```ts
 * // 1. Single-date lookup: "What is the state on day 1826?"
 * const state = engine.evaluate({ mode: 'single', at: 1826 })
 *
 * // 2. Range scan / dry-run preview: "Inspect the first 400 days to verify anchors"
 * const preview = engine.evaluate({
 *   mode: 'range',
 *   from: 0,
 *   to: 400,
 *   filter: { phaseName: 'Full Moon' }
 * })
 *
 * // 3. Next occurrence: "When is the next Full Moon after day 100?"
 * const next = engine.evaluate({
 *   mode: 'next',
 *   after: 100,
 *   filter: { ruleId: 'moon-cycle', phaseName: 'Full Moon' }
 * })
 * ```
 */
export type RhythmQuery =
  | {
  mode: 'single'
  /** Target position in {@link CalendarRhythmConfig.baseUnit}. */
  at: number
}
  | {
  mode: 'range'
  /** Inclusive start position in {@link CalendarRhythmConfig.baseUnit}. */
  from: number
  /** Inclusive end position in {@link CalendarRhythmConfig.baseUnit}. */
  to: number
  /** Optional filter to return only matching dates (e.g., all full moons in a year). */
  filter?: RhythmQueryFilter
}
  | {
  mode: 'next'
  /** Exclusive starting position in {@link CalendarRhythmConfig.baseUnit}. */
  after: number
  /** Filter defining which occurrence to search for. */
  filter: RhythmQueryFilter
  /** Safety cap in base units to prevent infinite scans on impossible filters. */
  maxSearchSpan?: number
}

/**
 * Filter criteria used by `'range'` scans and `'next'` occurrence queries.
 */
export type RhythmQueryFilter = {
  /** Match dates where this specific rule ID fired. */
  ruleId?: string
  /** Match dates currently inside a phase bucket with this name. */
  phaseName?: string
  /** Match dates carrying a specific tag key (and optional value). */
  tag?: { key: string, value?: string | number | boolean }
  /** Match only intercalary/leap days (`true`) or regular days (`false`). */
  isIntercalary?: boolean
}

/**
 * Contract for the rhythm engine implementation, including a dry-run preview helper
 * so users can verify anchor alignment and drift before committing a YAML config.
 */
export type CalendarRhythmEngine = {
  /** Evaluates a `'single'`, `'range'`, or `'next'` query against the configured rules. */
  evaluate(query: RhythmQuery): EvaluatedDateState[]

  /**
   * Dry-run helper returning evaluated dates plus human-readable diagnostics
   * (e.g., drift warnings, overlapping rules, or off-by-one anchor hints).
   */
  preview(from: number, to: number): {
    dates: EvaluatedDateState[]
    warnings: string[]
  }
}
