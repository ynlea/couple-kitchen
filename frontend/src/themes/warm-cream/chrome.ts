import type { ThemeChromeColors } from '../chrome'

/** Keep in sync with warm-cream/tokens.scss and custom-tab-bar tab-theme-warm-cream. */
export const warmCreamChrome: ThemeChromeColors = {
  switchOn: '#ef8a52',
  confirm: '#d96f38',
  ctaFrom: '#f8a772',
  ctaTo: '#ec8248',
  danger: '#d94f5c',
  dangerBg: 'rgba(217, 79, 92, 0.12)',
  muted: '#c2aa9b',
  text: '#473226',
  textSecondary: '#8c705e',
  paper: '#fffcf8',
  paperWarm: '#fff3e6',
  bg: '#fff8f1',
  grayBg: '#fcf5ee',
  primaryBg: '#fff5ec',
  primary: '#ef8a52',
  tab: {
    barBg: 'rgba(255, 252, 248, 0.96)',
    barBorder: 'rgba(239, 174, 128, 0.25)',
    barShadow: '0 -6rpx 24rpx rgba(214, 132, 76, 0.065)',
    label: '#8c705e',
    activeBorder: 'transparent',
    activeBg: 'rgba(252, 198, 158, 0.36)',
    activeLabel: '#ef8a52',
    activeShadow: 'none',
    tape: 'transparent'
  },
  healthCalendar: {
    periodBg: 'rgba(238, 114, 108, 0.24)',
    periodBorder: 'rgba(226, 94, 88, 0.46)',
    predictedBg: 'rgba(246, 158, 146, 0.14)',
    predictedBorder: 'rgba(228, 102, 96, 0.62)',
    fertileBg: 'rgba(248, 186, 104, 0.22)',
    ovulationBg: 'rgba(138, 184, 142, 0.28)',
    ovulationBorder: 'rgba(94, 148, 104, 0.68)',
    ordinaryBg: 'rgba(246, 232, 218, 0.30)',
    selectedGlow: 'rgba(239, 138, 82, 0.30)'
  }
}
