import type { ThemeChromeColors } from '../chrome'

/** Keep in sync with starry-taro/tokens.scss and page-meta-plugin.js THEME_CHROME_TABLE. */
export const starryTaroChrome: ThemeChromeColors = {
  isDark: true,
  switchOn: '#c6a0ff',
  confirm: '#a982fa',
  ctaFrom: '#b48aff',
  ctaTo: '#7c66ee',
  danger: '#ff8aa8',
  dangerBg: 'rgba(255, 138, 168, 0.20)',
  muted: '#9a88c4',
  text: '#faf7ff',
  textSecondary: '#ddd0f5',
  paper: '#322368',
  paperWarm: '#3f2b7c',
  bg: '#241950',
  grayBg: 'rgba(208, 192, 248, 0.16)',
  primaryBg: 'rgba(196, 160, 255, 0.22)',
  primary: '#d2b2ff',
  tab: {
    barBg: 'rgba(54, 38, 112, 0.72)',
    barBorder: 'rgba(232, 214, 255, 0.34)',
    barShadow: '0 18rpx 42rpx rgba(12, 7, 36, 0.44)',
    label: '#cbbce8',
    activeBorder: 'rgba(247, 225, 160, 0.40)',
    activeBg: 'linear-gradient(135deg, rgba(196, 160, 255, 0.36), rgba(247, 225, 160, 0.26))',
    activeLabel: '#f7e1a0',
    activeShadow: '0 0 22rpx rgba(196, 160, 255, 0.36)',
    tape: 'transparent'
  },
  healthCalendar: {
    periodBg: 'rgba(252, 134, 176, 0.30)',
    periodBorder: 'rgba(255, 160, 196, 0.66)',
    predictedBg: 'rgba(252, 162, 198, 0.20)',
    predictedBorder: 'rgba(255, 176, 208, 0.68)',
    fertileBg: 'rgba(126, 198, 255, 0.28)',
    ovulationBg: 'rgba(250, 214, 126, 0.34)',
    ovulationBorder: 'rgba(255, 224, 142, 0.80)',
    ordinaryBg: 'rgba(206, 188, 248, 0.16)',
    selectedGlow: 'rgba(210, 178, 255, 0.50)'
  }
}
