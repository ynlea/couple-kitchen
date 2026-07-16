import type { ThemeChromeColors } from '../chrome'

/** Keep in sync with warm-cream/tokens.scss and custom-tab-bar tab-theme-warm-cream. */
export const warmCreamChrome: ThemeChromeColors = {
  switchOn: '#e8843d',
  confirm: '#cf6a2d',
  ctaFrom: '#f5a36a',
  ctaTo: '#e8843d',
  danger: '#c45a2d',
  dangerBg: 'rgba(232, 132, 61, 0.16)',
  muted: '#bbafa0',
  text: '#3d2a1a',
  textSecondary: '#8f7a68',
  paper: '#fffdf7',
  paperWarm: '#fff6e9',
  bg: '#fff8f0',
  grayBg: '#fbf2e8',
  primaryBg: '#fff3e0',
  primary: '#e8843d',
  tab: {
    barBg: 'rgba(255, 253, 247, 0.98)',
    barBorder: '#f0e8de',
    barShadow: '0 -6rpx 24rpx rgba(133, 82, 45, 0.08)',
    label: '#8f7a68',
    activeBorder: 'rgba(231, 201, 172, 0.72)',
    activeBg: 'rgba(255, 243, 224, 0.82)',
    activeLabel: '#e8843d',
    activeShadow: '3rpx 3rpx 0 rgba(232, 132, 61, 0.12)',
    tape: 'rgba(245, 163, 106, 0.28)'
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
