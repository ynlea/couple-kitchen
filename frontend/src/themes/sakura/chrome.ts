import type { ThemeChromeColors } from '../chrome'

/** Keep in sync with sakura/tokens.scss and custom-tab-bar tab-theme-sakura. */
export const sakuraChrome: ThemeChromeColors = {
  switchOn: '#ec759c',
  confirm: '#d85a86',
  ctaFrom: '#f693b4',
  ctaTo: '#ea6f99',
  danger: '#d45b7c',
  dangerBg: 'rgba(212, 91, 124, 0.12)',
  muted: '#c2a5b0',
  text: '#4a2d38',
  textSecondary: '#8b6875',
  paper: '#fff9fb',
  paperWarm: '#ffeff4',
  bg: '#fff5f8',
  grayBg: '#fcf2f5',
  primaryBg: '#fff0f5',
  primary: '#ec759c',
  tab: {
    barBg: 'rgba(255, 249, 251, 0.96)',
    barBorder: 'rgba(236, 158, 184, 0.26)',
    barShadow: '0 -6rpx 24rpx rgba(214, 114, 150, 0.065)',
    label: '#8b6875',
    activeBorder: 'transparent',
    activeBg: 'rgba(249, 174, 200, 0.34)',
    activeLabel: '#ec759c',
    activeShadow: 'none',
    tape: 'transparent'
  },
  healthCalendar: {
    periodBg: 'rgba(204, 54, 94, 0.3)',
    periodBorder: 'rgba(181, 40, 78, 0.18)',
    predictedBg: 'rgba(216, 93, 133, 0.06)',
    predictedBorder: 'rgba(196, 66, 105, 0.62)',
    fertileBg: 'rgba(240, 190, 82, 0.24)',
    ovulationBg: 'rgba(143, 94, 167, 0.22)',
    ovulationBorder: 'rgba(119, 67, 148, 0.62)',
    ordinaryBg: 'rgba(123, 178, 118, 0.18)',
    selectedGlow: 'rgba(216, 93, 133, 0.12)'
  }
}
