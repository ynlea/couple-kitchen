import Taro from '@tarojs/taro'

export { extractChosenAvatarPath } from './avatar-picker'

export type CropScale = '1:1' | '3:4' | '4:3' | '4:5' | '5:4' | '9:16' | '16:9'

export interface PickImagesOptions {
  count: number
  sizeType?: Array<'original' | 'compressed'>
  sourceType?: Array<'album' | 'camera'>
}

export interface PickAndCropImagesOptions extends PickImagesOptions {
  cropScale: CropScale
}

interface PickFailure {
  code: 'cancelled' | 'unauthorized' | 'failed'
  message: string
}

/** pickAndCropImages 抛出携带 code 的错误，调用方可区分用户取消与真实失败。 */
export class PickImageError extends Error {
  code: PickFailure['code']

  constructor (code: PickFailure['code'], message: string) {
    super(message)
    this.code = code
  }
}

function getAuthErrorMessage () {
  return '需要相册权限才能选择图片，请在设置中开启'
}

/**
 * 相册/相机授权被拒时引导用户去设置页开启。
 * 返回 true 表示权限当前可用。
 */
async function ensureMediaPermission (): Promise<boolean> {
  try {
    const setting = await Taro.getSetting()
    const authSetting = (setting.authSetting ?? {}) as Record<string, boolean | undefined>
    const albumGranted = authSetting['scope.album'] !== false
    const cameraGranted = authSetting['scope.camera'] !== false
    // 至少有一个来源可用即可（chooseMedia 允许只从可用来源选）
    if (albumGranted || cameraGranted) return true

    const openResult = await Taro.showModal({
      title: '无法打开相册',
      content: '相册权限已被拒绝，是否前往设置开启？',
      confirmText: '去设置',
      cancelText: '取消'
    })
    if (!openResult.confirm) throw new PickImageError('cancelled', '用户取消授权')

    await Taro.openSetting()
    const after = await Taro.getSetting()
    const afterAuth = (after.authSetting ?? {}) as Record<string, boolean | undefined>
    if (afterAuth['scope.album'] === false && afterAuth['scope.camera'] === false) {
      throw new PickImageError('unauthorized', getAuthErrorMessage())
    }
    return true
  } catch (error) {
    if (error instanceof PickImageError) throw error
    // getSetting 本身失败时不阻断选图，交给后续 chooseMedia 的错误处理
    return true
  }
}

export async function pickImages (options: PickImagesOptions) {
  await ensureMediaPermission()

  try {
    // chooseImage 已被微信废弃且在部分设备静默失败，统一改用 chooseMedia。
    const result = await Taro.chooseMedia({
      count: Math.max(1, Math.floor(options.count)),
      mediaType: ['image'],
      sourceType: options.sourceType ?? ['album', 'camera'],
      sizeType: options.sizeType ?? ['compressed']
    })
    return (result.tempFiles ?? [])
      .map(file => file.tempFilePath)
      .filter((path): path is string => typeof path === 'string' && path.trim().length > 0)
  } catch (error) {
    throw normalizePickError(error)
  }
}

function normalizePickError (error: unknown): PickImageError {
  const errMsg = typeof error === 'object' && error !== null
    ? String((error as { errMsg?: string }).errMsg ?? '')
    : ''

  // 用户主动取消不算失败，调用方按 cancelled 静默处理
  if (/cancel/i.test(errMsg)) return new PickImageError('cancelled', '用户取消')

  if (/auth|permission|deny/i.test(errMsg)) {
    return new PickImageError('unauthorized', getAuthErrorMessage())
  }

  return new PickImageError('failed', errMsg || '选择图片失败，请重试')
}

export async function cropImageIfPossible (src: string, cropScale: CropScale) {
  const source = src.trim()
  if (!source) return src

  if (!canUseCropImage()) {
    return source
  }

  try {
    const result = await Taro.cropImage({
      src: source,
      cropScale
    })
    const cropped = result.tempFilePath?.trim()
    return cropped || source
  } catch (error) {
    const errMsg = typeof error === 'object' && error !== null
      ? String((error as { errMsg?: string }).errMsg ?? '')
      : ''
    // 取消裁剪回退原图；超时/失败也回退原图但不中断流程
    if (/cancel/i.test(errMsg)) return source
    console.warn('[image-picker] cropImage failed, fallback to original:', errMsg)
    return source
  }
}

export async function pickAndCropImages (options: PickAndCropImagesOptions) {
  // 失败统一在 picker 内提示（取消静默），调用方拿到空数组自然终止，不再“无反应”。
  let selected: string[]
  try {
    selected = await pickImages(options)
  } catch (error) {
    if (error instanceof PickImageError && error.code !== 'cancelled') {
      void Taro.showToast({ title: error.message, icon: 'none' })
    }
    return []
  }

  const croppedPaths: string[] = []

  for (const path of selected) {
    croppedPaths.push(await cropImageIfPossible(path, options.cropScale))
  }

  return croppedPaths
}

function canUseCropImage () {
  try {
    if (typeof Taro.canIUse === 'function') {
      // canIUse 可用时以其结果为准，避免低版本仍触发 cropImage。
      return Taro.canIUse('cropImage')
    }
  } catch {
    // canIUse 异常时继续尝试调用 cropImage，失败再回退。
  }

  return typeof Taro.cropImage === 'function'
}
