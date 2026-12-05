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
    periodBg: 'rgba(242, 136, 170, 0.24)',
    periodBorder: 'rgba(236, 117, 156, 0.44)',
    predictedBg: 'rgba(248, 178, 202, 0.14)',
    predictedBorder: 'rgba(236, 117, 156, 0.62)',
    fertileBg: 'rgba(190, 162, 232, 0.16)',
    ovulationBg: 'rgba(168, 130, 222, 0.28)',
    ovulationBorder: 'rgba(146, 102, 208, 0.68)',
    ordinaryBg: 'rgba(246, 224, 232, 0.24)',
    selectedGlow: 'rgba(236, 117, 156, 0.30)'
  }
}
