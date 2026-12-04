import Taro from '@tarojs/taro'

/**
 * 轻触震动反馈（点菜、切标签、抽菜签等高频轻量操作）
 */
export function triggerLightHaptic () {
  try {
    Taro.vibrateShort({ type: 'light' })
  } catch {
    // 忽略不支持震动的宿主环境
  }
}

/**
 * 中等震动反馈（提交订单、确认完成等仪式感操作）
 */
export function triggerMediumHaptic () {
  try {
    Taro.vibrateShort({ type: 'medium' })
  } catch {
    // 忽略不支持震动的宿主环境
  }
}
