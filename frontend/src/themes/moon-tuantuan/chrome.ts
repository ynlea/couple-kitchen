import type { ThemeChromeColors } from '../chrome'

/** Keep in sync with moon-tuantuan/tokens.scss and custom-tab-bar tab-theme-moon-tuantuan. */
export const moonTuantuanChrome: ThemeChromeColors = {
  switchOn: '#e59cab',
  confirm: '#d07f92',
  ctaFrom: '#f1bfca',
  ctaTo: '#e59cab',
  danger: '#cf7a6c',
  dangerBg: 'rgba(207, 122, 108, 0.13)',
  muted: '#bfa99c',
  text: '#563e32',
  textSecondary: '#876e60',
  paper: '#fdfbf8',
  paperWarm: '#f7f0e9',
  bg: '#faf5f0',
  grayBg: '#f5f0ec',
  primaryBg: '#fcf3f5',
  primary: '#e59cab',
  tab: {
    barBg: 'rgba(255, 254, 250, 0.96)',
    barBorder: 'rgba(224, 198, 184, 0.32)',
    barShadow: '0 -6rpx 24rpx rgba(114, 74, 54, 0.045)',
    label: '#876e60',
    activeBorder: 'transparent',
    activeBg: 'rgba(244, 205, 214, 0.32)',
    activeLabel: '#d07f92',
    activeShadow: 'none',
    tape: 'transparent'
  },
  healthCalendar: {
    periodBg: 'rgba(245, 168, 184, 0.28)',
    periodBorder: 'rgba(232, 137, 156, 0.35)',
    predictedBg: 'rgba(127, 200, 248, 0.10)',
    predictedBorder: 'rgba(91, 173, 232, 0.50)',
    fertileBg: 'rgba(168, 212, 160, 0.24)',
    ovulationBg: 'rgba(253, 232, 181, 0.35)',
    ovulationBorder: 'rgba(232, 196, 120, 0.50)',
    ordinaryBg: 'rgba(255, 214, 230, 0.20)',
    selectedGlow: 'rgba(245, 168, 184, 0.14)'
  }
}
