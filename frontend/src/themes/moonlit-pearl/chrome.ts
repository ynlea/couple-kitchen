import type { ThemeChromeColors } from '../chrome'

/** Keep in sync with moonlit-pearl/tokens.scss and page-meta-plugin.js THEME_CHROME_TABLE. */
export const moonlitPearlChrome: ThemeChromeColors = {
  switchOn: '#5b93d6',
  confirm: '#3970b8',
  ctaFrom: '#7fb4f2',
  ctaTo: '#4d82cb',
  danger: '#e4687a',
  dangerBg: 'rgba(228, 104, 122, 0.12)',
  muted: '#a6b6c9',
  text: '#27374d',
  textSecondary: '#5e728c',
  paper: '#f8fbff',
  paperWarm: '#eaf2fa',
  bg: '#e5f0fc',
  grayBg: '#eef4fa',
  primaryBg: '#e7f2fc',
  primary: '#5b93d6',
  tab: {
    barBg: 'rgba(246, 250, 255, 0.92)',
    barBorder: 'rgba(124, 166, 216, 0.34)',
    barShadow: '0 14rpx 36rpx rgba(66, 104, 152, 0.12)',
    label: '#5e728c',
    activeBorder: 'rgba(124, 166, 216, 0.30)',
    activeBg: 'linear-gradient(135deg, rgba(164, 208, 252, 0.36), rgba(246, 204, 228, 0.28))',
    activeLabel: '#3970b8',
    activeShadow: '0 6rpx 16rpx rgba(91, 147, 214, 0.20)',
    tape: 'transparent'
  },
  healthCalendar: {
    periodBg: 'rgba(236, 122, 146, 0.24)',
    periodBorder: 'rgba(222, 98, 124, 0.48)',
    predictedBg: 'rgba(244, 168, 186, 0.16)',
    predictedBorder: 'rgba(222, 98, 124, 0.62)',
    fertileBg: 'rgba(74, 190, 184, 0.22)',
    ovulationBg: 'rgba(242, 204, 118, 0.32)',
    ovulationBorder: 'rgba(216, 168, 66, 0.72)',
    ordinaryBg: 'rgba(216, 232, 248, 0.36)',
    selectedGlow: 'rgba(91, 147, 214, 0.32)'
  }
}
