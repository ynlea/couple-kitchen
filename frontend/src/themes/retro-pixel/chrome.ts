import type { ThemeChromeColors } from '../chrome'

/** Keep in sync with retro-pixel/tokens.scss and page-meta-plugin.js THEME_CHROME_TABLE. */
export const retroPixelChrome: ThemeChromeColors = {
  switchOn: '#ef6853',
  confirm: '#c94632',
  ctaFrom: '#f1745c',
  ctaTo: '#d9523e',
  danger: '#d94848',
  dangerBg: '#fdeae8',
  muted: '#b59984',
  text: '#4a3226',
  textSecondary: '#7c5c49',
  paper: '#fffaf0',
  paperWarm: '#f3e4c3',
  bg: '#fbf2dd',
  grayBg: '#efe3c9',
  primaryBg: '#ffefe6',
  primary: '#ef6853',
  tab: {
    barBg: '#fff8e6',
    barBorder: '#4a3226',
    barShadow: '6rpx 6rpx 0 #4a3226',
    label: '#7c5c49',
    activeBorder: '#4a3226',
    activeBg: '#ffd452',
    activeLabel: '#4a3226',
    activeShadow: 'inset 0 4rpx 0 #fff4b8',
    tape: 'transparent'
  },
  healthCalendar: {
    periodBg: '#ffcbc4',
    periodBorder: '#d9433b',
    predictedBg: '#ffeae6',
    predictedBorder: '#eb6d65',
    fertileBg: '#ccefd9',
    ovulationBg: '#ffe588',
    ovulationBorder: '#cf8c12',
    ordinaryBg: '#f1e2be',
    selectedGlow: 'rgba(74, 50, 38, 0.30)'
  }
}
