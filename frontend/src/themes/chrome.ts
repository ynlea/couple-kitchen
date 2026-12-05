/**
 * JS-readable theme chrome colors.
 * Used where CSS variables cannot reach: native switch, confirmColor, canvas, custom-tab-bar docs.
 * Values must stay in sync with themes/<name>/tokens.scss for the same theme.
 */

export interface ThemeTabChrome {
  barBg: string
  barBorder: string
  barShadow: string
  label: string
  activeBorder: string
  activeBg: string
  activeLabel: string
  activeShadow: string
  tape: string
}

export interface ThemeHealthCalendarChrome {
  periodBg: string
  periodBorder: string
  predictedBg: string
  predictedBorder: string
  fertileBg: string
  ovulationBg: string
  ovulationBorder: string
  ordinaryBg: string
  selectedGlow: string
}

export interface ThemeChromeColors {
  /** Whether the theme uses a dark sky/canvas requiring white status-bar text */
  isDark?: boolean
  /** Native <switch color> */
  switchOn: string
  /** wx.showModal confirmColor */
  confirm: string
  /** Primary CTA gradient ends */
  ctaFrom: string
  ctaTo: string
  /** Low stock / overdue / danger text */
  danger: string
  dangerBg: string
  /** Muted text used on canvas when not emphasized */
  muted: string
  /** Canvas body text (titles/meta when not brand-colored) */
  text: string
  textSecondary: string
  /** Canvas paper / soft fills */
  paper: string
  paperWarm: string
  bg: string
  grayBg: string
  primaryBg: string
  primary: string
  tab: ThemeTabChrome
  healthCalendar: ThemeHealthCalendarChrome
}
