import type { ThemeChromeColors } from '../chrome'

/** Keep in sync with suzukaze/tokens.scss and custom-tab-bar tab-theme-suzukaze. */
export const suzukazeChrome: ThemeChromeColors = {
  switchOn: '#6DAEC5',
  confirm: '#4A8FA6',
  ctaFrom: '#9DCBDB',
  ctaTo: '#6DAEC5',
  danger: '#B45C72',
  dangerBg: 'rgba(180, 92, 114, 0.14)',
  muted: '#A0BCC5',
  text: '#2C434D',
  textSecondary: '#6B838D',
  paper: '#F8FBFC',
  paperWarm: '#F2F7F9',
  bg: '#F4F9FB',
  grayBg: '#EEF3F5',
  primaryBg: '#EFF7FA',
  primary: '#6DAEC5',
  tab: {
    barBg: 'rgba(248, 251, 252, 0.98)',
    barBorder: '#CDE2E8',
    barShadow: '0 -6rpx 24rpx rgba(53, 74, 85, 0.06)',
    label: '#6B838D',
    activeBorder: 'rgba(176, 208, 218, 0.62)',
    activeBg: 'rgba(239, 247, 250, 0.72)',
    activeLabel: '#4A8FA6',
    activeShadow: '3rpx 3rpx 0 rgba(109, 174, 197, 0.10)',
    tape: 'rgba(157, 203, 219, 0.26)'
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
