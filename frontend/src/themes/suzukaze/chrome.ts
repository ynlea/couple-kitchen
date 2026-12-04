import type { ThemeChromeColors } from '../chrome'

/** Keep in sync with suzukaze/tokens.scss and custom-tab-bar tab-theme-suzukaze. */
export const suzukazeChrome: ThemeChromeColors = {
  switchOn: '#6fa4b8',
  confirm: '#52879b',
  ctaFrom: '#9ac2d0',
  ctaTo: '#6fa4b8',
  danger: '#b06276',
  dangerBg: 'rgba(176, 98, 118, 0.12)',
  muted: '#a1b6be',
  text: '#31454d',
  textSecondary: '#6c8088',
  paper: '#f8fbfc',
  paperWarm: '#edf3f5',
  bg: '#f3f7f9',
  grayBg: '#edf2f4',
  primaryBg: '#f0f6f8',
  primary: '#6fa4b8',
  tab: {
    barBg: 'rgba(252, 254, 254, 0.96)',
    barBorder: 'rgba(176, 204, 214, 0.30)',
    barShadow: '0 -6rpx 24rpx rgba(58, 92, 108, 0.045)',
    label: '#6c8088',
    activeBorder: 'transparent',
    activeBg: 'rgba(162, 199, 212, 0.28)',
    activeLabel: '#52879b',
    activeShadow: 'none',
    tape: 'transparent'
  },
  healthCalendar: {
    periodBg: 'rgba(196, 92, 85, 0.26)',
    periodBorder: 'rgba(175, 70, 62, 0.20)',
    predictedBg: 'rgba(109, 174, 197, 0.08)',
    predictedBorder: 'rgba(74, 143, 166, 0.55)',
    fertileBg: 'rgba(172, 186, 82, 0.24)',
    ovulationBg: 'rgba(120, 130, 160, 0.22)',
    ovulationBorder: 'rgba(90, 100, 140, 0.55)',
    ordinaryBg: 'rgba(123, 168, 150, 0.18)',
    selectedGlow: 'rgba(109, 174, 197, 0.12)'
  }
}
