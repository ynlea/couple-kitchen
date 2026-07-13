import Taro from '@tarojs/taro'

export type CropScale = '1:1' | '3:4' | '4:3' | '4:5' | '5:4' | '9:16' | '16:9'

export interface PickImagesOptions {
  count: number
  sizeType?: Array<'original' | 'compressed'>
  sourceType?: Array<'album' | 'camera'>
}

export interface PickAndCropImagesOptions extends PickImagesOptions {
  cropScale: CropScale
}

export async function pickImages (options: PickImagesOptions) {
  const count = Math.max(1, Math.floor(options.count))
  const result = await Taro.chooseImage({
    count,
    sizeType: options.sizeType ?? ['compressed'],
    sourceType: options.sourceType ?? ['album', 'camera']
  })

  return (result.tempFilePaths ?? []).filter((path): path is string => typeof path === 'string' && path.trim().length > 0)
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
  } catch {
    // 取消裁剪、低版本或不支持时回退原图，不阻断上传。
    return source
  }
}

export async function pickAndCropImages (options: PickAndCropImagesOptions) {
  const selected = await pickImages(options)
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
