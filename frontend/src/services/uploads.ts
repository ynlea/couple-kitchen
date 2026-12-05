import Taro from '@tarojs/taro'
import { ApiError, buildApiUrl } from './http'

export interface UploadedObjectResponse {
  id: string
  bucket: string
  objectKey: string
  url: string
  contentType: string
  size: number
  createdAt: string
}

export async function uploadDishReviewPhoto (
  token: string,
  filePath: string
) {
  return uploadImageFile(token, filePath, '/uploads/dish-review-photo')
}

export async function uploadAvatar (
  token: string,
  filePath: string
) {
  return uploadImageFile(token, filePath, '/uploads/avatar')
}

export async function uploadJournalSupplementPhoto (
  token: string,
  filePath: string
) {
  return uploadImageFile(token, filePath, '/uploads/journal-supplements')
}

export async function uploadMedicineImage (
  token: string,
  filePath: string
) {
  return uploadImageFile(token, filePath, '/uploads/medicine-image')
}

export async function uploadAdminDishImage (
  token: string,
  filePath: string
) {
  return uploadImageFile(token, filePath, '/admin/uploads/dish-image')
}

async function uploadImageFile (
  token: string,
  filePath: string,
  path: string
) {
  const response = await Taro.uploadFile({
    url: buildApiUrl(path),
    filePath,
    name: 'file',
    header: {
      Authorization: `Bearer ${token}`
    }
  })
  const data = parseUploadResponse(response.data)

  if (response.statusCode >= 200 && response.statusCode < 300 && isUploadedObjectResponse(data)) {
    return data
  }

  throw new ApiError(
    response.statusCode,
    getUploadErrorMessage(data),
    data
  )
}

function parseUploadResponse (data: string) {
  try {
    return JSON.parse(data) as unknown
  } catch {
    return data
  }
}

function isUploadedObjectResponse (value: unknown): value is UploadedObjectResponse {
  if (!value || typeof value !== 'object') return false

  const uploaded = value as Partial<UploadedObjectResponse>
  return typeof uploaded.id === 'string' &&
    typeof uploaded.bucket === 'string' &&
    typeof uploaded.objectKey === 'string' &&
    typeof uploaded.url === 'string' &&
    typeof uploaded.contentType === 'string' &&
    typeof uploaded.size === 'number' &&
    typeof uploaded.createdAt === 'string'
}

function getUploadErrorMessage (data: unknown) {
  if (!data || typeof data !== 'object') {
    return '上传失败'
  }

  const maybeError = data as { message?: unknown }
  if (typeof maybeError.message === 'string') {
    return maybeError.message
  }

  if (Array.isArray(maybeError.message)) {
    return maybeError.message.join(', ')
  }

  return '上传失败'
}
