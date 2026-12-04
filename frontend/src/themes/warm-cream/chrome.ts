import type { ThemeChromeColors } from '../chrome'

/** Keep in sync with warm-cream/tokens.scss and custom-tab-bar tab-theme-warm-cream. */
export const warmCreamChrome: ThemeChromeColors = {
  switchOn: '#d6844b',
  confirm: '#bc6d37',
  ctaFrom: '#e6a473',
  ctaTo: '#d6844b',
  danger: '#bd613c',
  dangerBg: 'rgba(214, 132, 75, 0.14)',
  muted: '#b8aba0',
  text: '#423225',
  textSecondary: '#8a796b',
  paper: '#fdfbf6',
  paperWarm: '#f6efe4',
  bg: '#faf5ee',
  grayBg: '#f6efe7',
  primaryBg: '#fcf3e8',
  primary: '#d6844b',
  tab: {
    barBg: 'rgba(255, 254, 250, 0.96)',
    barBorder: 'rgba(216, 192, 170, 0.34)',
    barShadow: '0 -6rpx 24rpx rgba(118, 76, 44, 0.045)',
    label: '#8a796b',
    activeBorder: 'transparent',
    activeBg: 'rgba(235, 176, 132, 0.28)',
    activeLabel: '#d6844b',
    activeShadow: 'none',
    tape: 'transparent'
  },
  healthCalendar: {
    periodBg: 'rgba(214, 92, 58, 0.28)',
    periodBorder: 'rgba(180, 70, 40, 0.22)',
    predictedBg: 'rgba(232, 132, 61, 0.08)',
    predictedBorder: 'rgba(207, 106, 45, 0.55)',
    fertileBg: 'rgba(212, 176, 74, 0.26)',
    ovulationBg: 'rgba(140, 138, 78, 0.24)',
    ovulationBorder: 'rgba(109, 107, 57, 0.55)',
    ordinaryBg: 'rgba(140, 168, 120, 0.2)',
    selectedGlow: 'rgba(232, 132, 61, 0.14)'
  }
}
