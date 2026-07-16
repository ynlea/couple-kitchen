import type { ThemeChromeColors } from '../chrome'

/** Keep in sync with sakura/tokens.scss and custom-tab-bar tab-theme-sakura. */
export const sakuraChrome: ThemeChromeColors = {
  switchOn: '#d76b8a',
  confirm: '#d85d85',
  ctaFrom: '#f0a0b8',
  ctaTo: '#df6f91',
  danger: '#c45a78',
  dangerBg: 'rgba(216, 93, 133, 0.14)',
  muted: '#bca4aa',
  text: '#4c2d38',
  textSecondary: '#8b6b73',
  paper: '#fefaf7',
  paperWarm: '#fdf5ee',
  bg: '#faf5f2',
  grayBg: '#f9efed',
  primaryBg: '#fff0f4',
  primary: '#df6f91',
  tab: {
    barBg: 'rgba(254, 250, 247, 0.98)',
    barBorder: '#edced6',
    barShadow: '0 -6rpx 24rpx rgba(135, 80, 98, 0.06)',
    label: '#8b6b73',
    activeBorder: 'rgba(224, 174, 187, 0.62)',
    activeBg: 'rgba(255, 240, 244, 0.72)',
    activeLabel: '#df6f91',
    activeShadow: '3rpx 3rpx 0 rgba(223, 111, 145, 0.10)',
    tape: 'rgba(247, 168, 189, 0.22)'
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
