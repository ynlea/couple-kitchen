export type ModalVariant = 'floating' | 'center' | 'sheet'

export interface ModalLayoutInput {
  variant: ModalVariant
  windowHeight: number
  safeAreaBottom?: number
  headHeight?: number
  footHeight?: number
  contentHeight?: number | null
  maxHeightRatio?: number
  extraVerticalReservePx?: number
}

export interface ModalLayoutResult {
  maxPanelPx: number
  maxBodyPx: number
  isOverflowing: boolean
  bodyHeightPx: number | null
}

export const DEFAULT_MODAL_MAX_HEIGHT_RATIO: Record<ModalVariant, number> = {
  center: 0.80,
  floating: 0.84,
  sheet: 0.88
}

const MIN_PANEL_PX = 240
const MIN_BODY_PX = 160
const OVERFLOW_TOLERANCE_PX = 2
const TOP_BREATHING_ROOM_PX = 48
const FLOATING_BOTTOM_GAP_PX = 12
const BORDER_ALLOWANCE_PX = 2

/**
 * 计算全局弹窗在不同形态下的可用高度与滚动区策略：
 * - 内容未超出可用上限时，bodyHeightPx 为 null（使用 height: auto 紧贴内容，消除底部空白）
 * - 内容超出上限时，显式锁定像素级 bodyHeightPx，避免微信 WebView 中 scroll-view 仅靠 max-height 导致滑不动
 */
export function computeModalBodyLayout (input: ModalLayoutInput): ModalLayoutResult {
  const safeWindowHeight = Number.isFinite(input.windowHeight) && input.windowHeight > 0
    ? input.windowHeight
    : 667
  const safeAreaBottom = Math.max(0, input.safeAreaBottom ?? 0)
  const headHeight = Math.max(0, input.headHeight ?? 0)
  const footHeight = Math.max(0, input.footHeight ?? 0)
  const extraReserve = Math.max(0, input.extraVerticalReservePx ?? 0)
  const ratio = clampRatio(input.maxHeightRatio ?? DEFAULT_MODAL_MAX_HEIGHT_RATIO[input.variant])

  let externalVerticalMargin = TOP_BREATHING_ROOM_PX + extraReserve
  let internalSafeBottom = 0

  if (input.variant === 'floating') {
    externalVerticalMargin = TOP_BREATHING_ROOM_PX + safeAreaBottom + FLOATING_BOTTOM_GAP_PX + extraReserve
  } else if (input.variant === 'center') {
    externalVerticalMargin = TOP_BREATHING_ROOM_PX + safeAreaBottom + extraReserve
  } else {
    internalSafeBottom = safeAreaBottom
  }

  const maxPanelPx = Math.max(
    MIN_PANEL_PX,
    Math.floor(Math.min(safeWindowHeight * ratio, safeWindowHeight - externalVerticalMargin))
  )

  const maxBodyPx = Math.max(
    MIN_BODY_PX,
    Math.floor(maxPanelPx - headHeight - footHeight - internalSafeBottom - BORDER_ALLOWANCE_PX)
  )

  const contentHeight = input.contentHeight
  if (contentHeight == null || !Number.isFinite(contentHeight) || contentHeight <= 0) {
    return {
      maxPanelPx,
      maxBodyPx,
      isOverflowing: false,
      bodyHeightPx: null
    }
  }

  const isOverflowing = contentHeight > maxBodyPx + OVERFLOW_TOLERANCE_PX
  return {
    maxPanelPx,
    maxBodyPx,
    isOverflowing,
    bodyHeightPx: isOverflowing ? maxBodyPx : null
  }
}

function clampRatio (value: number) {
  if (!Number.isFinite(value)) return 0.84
  return Math.min(0.92, Math.max(0.4, value))
}
