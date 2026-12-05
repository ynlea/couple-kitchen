import type { ThemeChromeColors } from '../chrome'

/** Keep in sync with starry-taro/tokens.scss and custom-tab-bar tab-theme-starry-taro. */
export const starryTaroChrome: ThemeChromeColors = {
  isDark: true,
  switchOn: '#b993ff',
  confirm: '#9b74f2',
  ctaFrom: '#a67dff',
  ctaTo: '#6f5be0',
  danger: '#ff7f9e',
  dangerBg: 'rgba(255, 127, 158, 0.16)',
  muted: '#8778ab',
  text: '#f7f3ff',
  textSecondary: '#cbbde6',
  paper: '#201842',
  paperWarm: '#2c1e50',
  bg: '#15112c',
  grayBg: 'rgba(196, 180, 236, 0.12)',
  primaryBg: 'rgba(182, 146, 255, 0.18)',
  primary: '#c9a6ff',
  tab: {
    barBg: 'rgba(22, 17, 46, 0.90)',
    barBorder: 'rgba(208, 186, 255, 0.24)',
    barShadow: '0 -8rpx 30rpx rgba(7, 4, 22, 0.45)',
    label: '#b8a8d9',
    activeBorder: 'transparent',
    activeBg: 'linear-gradient(135deg, rgba(186, 148, 255, 0.34), rgba(244, 206, 126, 0.26))',
    activeLabel: '#f2d996',
    activeShadow: '0 0 18rpx rgba(186, 148, 255, 0.32)',
    tape: 'transparent'
  },
  healthCalendar: {
    periodBg: 'rgba(248, 126, 168, 0.28)',
    periodBorder: 'rgba(255, 148, 186, 0.62)',
    predictedBg: 'rgba(248, 152, 188, 0.16)',
    predictedBorder: 'rgba(255, 164, 198, 0.64)',
    fertileBg: 'rgba(116, 188, 255, 0.24)',
    ovulationBg: 'rgba(246, 206, 114, 0.30)',
    ovulationBorder: 'rgba(250, 214, 128, 0.76)',
    ordinaryBg: 'rgba(190, 174, 236, 0.12)',
    selectedGlow: 'rgba(201, 166, 255, 0.46)'
  }
}
