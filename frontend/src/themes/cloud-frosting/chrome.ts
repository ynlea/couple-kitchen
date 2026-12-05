import type { ThemeChromeColors } from '../chrome'

/** Keep in sync with cloud-frosting/tokens.scss and custom-tab-bar tab-theme-cloud-frosting. */
export const cloudFrostingChrome: ThemeChromeColors = {
  switchOn: '#8474f6',
  confirm: '#6755e8',
  ctaFrom: '#b490ff',
  ctaTo: '#7288ff',
  danger: '#f26b6b',
  dangerBg: 'rgba(242, 107, 107, 0.12)',
  muted: '#b8accb',
  text: '#3f3154',
  textSecondary: '#76678f',
  paper: '#fcf9ff',
  paperWarm: '#ffedf7',
  bg: '#eef1ff',
  grayBg: '#f5f2fc',
  primaryBg: '#ece8ff',
  primary: '#8474f6',
  tab: {
    barBg: 'rgba(250, 248, 255, 0.95)',
    barBorder: 'rgba(168, 154, 244, 0.30)',
    barShadow: '0 -6rpx 26rpx rgba(132, 116, 246, 0.09)',
    label: '#76678f',
    activeBorder: 'transparent',
    activeBg: 'linear-gradient(135deg, rgba(186, 168, 255, 0.38), rgba(255, 186, 224, 0.36))',
    activeLabel: '#7666ee',
    activeShadow: '0 4rpx 14rpx rgba(164, 148, 252, 0.24)',
    tape: 'transparent'
  },
  healthCalendar: {
    periodBg: 'rgba(246, 134, 166, 0.24)',
    periodBorder: 'rgba(232, 106, 146, 0.48)',
    predictedBg: 'rgba(250, 178, 202, 0.17)',
    predictedBorder: 'rgba(232, 106, 146, 0.64)',
    fertileBg: 'rgba(138, 176, 252, 0.24)',
    ovulationBg: 'rgba(250, 214, 122, 0.32)',
    ovulationBorder: 'rgba(224, 176, 68, 0.70)',
    ordinaryBg: 'rgba(230, 226, 252, 0.32)',
    selectedGlow: 'rgba(132, 116, 246, 0.34)'
  }
}
