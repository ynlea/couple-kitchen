interface ChooseAvatarDetail {
  avatarUrl?: unknown
  avatar_url?: unknown
}

interface ChooseAvatarEventLike {
  detail?: ChooseAvatarDetail
  mpEvent?: {
    detail?: ChooseAvatarDetail
  }
}

/**
 * 从微信 open-type="chooseAvatar" 回调事件中提取本地临时头像路径。
 * 兼容 Taro 标准化后的 detail 与原始 mpEvent.detail 字段命名差异。
 */
export function extractChosenAvatarPath (event: unknown): string {
  if (!event || typeof event !== 'object') return ''

  const record = event as ChooseAvatarEventLike
  const candidates = [
    record.detail?.avatarUrl,
    record.detail?.avatar_url,
    record.mpEvent?.detail?.avatarUrl,
    record.mpEvent?.detail?.avatar_url
  ]

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim()
    }
  }

  return ''
}
