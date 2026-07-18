import type { ThemeChromeColors } from '../chrome'

/** Keep in sync with moon-tuantuan/tokens.scss and custom-tab-bar tab-theme-moon-tuantuan. */
export const moonTuantuanChrome: ThemeChromeColors = {
  switchOn: '#F5A8B8',
  confirm: '#E8899C',
  ctaFrom: '#FFD6E6',
  ctaTo: '#F5A8B8',
  danger: '#D97A6A',
  dangerBg: 'rgba(217, 122, 106, 0.14)',
  muted: '#C4A99A',
  text: '#5A3D2E',
  textSecondary: '#8A6B5A',
  paper: '#FFFDF9',
  paperWarm: '#FFF8F2',
  bg: '#FFF9F4',
  grayBg: '#F5F1ED',
  primaryBg: '#FFF5F7',
  primary: '#F5A8B8',
  tab: {
    barBg: 'rgba(255, 253, 249, 0.98)',
    barBorder: '#F0DCD0',
    barShadow: '0 -6rpx 24rpx rgba(122, 75, 53, 0.06)',
    label: '#8A6B5A',
    activeBorder: 'rgba(255, 193, 204, 0.62)',
    activeBg: 'rgba(255, 245, 247, 0.78)',
    activeLabel: '#E8899C',
    activeShadow: '3rpx 3rpx 0 rgba(245, 168, 184, 0.12)',
    tape: 'rgba(255, 193, 204, 0.28)'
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
