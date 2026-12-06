import Taro from '@tarojs/taro'
import { HOUSEHOLD_MANAGEMENT_ROUTE } from '../constants/navigation'
import { useThemeStore } from '../stores/theme'
import {
  extractStorageQuotaExceededDetail,
  formatStorageBytes,
  type StorageQuotaExceededDetail
} from '../utils/storage-quota'
import { ApiError, buildApiUrl } from './http'

export interface UploadedObjectResponse {
  id: string
  bucket: string
  objectKey: string
  url: string
  contentType: string
  size: number
  storageBytes?: number
  createdAt: string
}

let isQuotaModalOpen = false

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

  const apiError = new ApiError(
    response.statusCode,
    getUploadErrorMessage(data),
    data
  )

  const quotaDetail = extractStorageQuotaExceededDetail(apiError)
  if (quotaDetail) {
    void showStorageQuotaExceededModal(quotaDetail)
  }

  throw apiError
}

async function showStorageQuotaExceededModal (detail: StorageQuotaExceededDetail) {
  if (isQuotaModalOpen) return
  isQuotaModalOpen = true

  let confirmColor: string | undefined
  try {
    confirmColor = useThemeStore().chrome.confirm
  } catch {
    confirmColor = undefined
  }

  const content = detail.limitBytes > 0
    ? `当前家庭已用 ${formatStorageBytes(detail.usedBytes)} / ${formatStorageBytes(detail.limitBytes)}，本次上传已超出空间上限。可前往「家庭管理」查看用量或清理闲置图片。`
    : detail.message

  try {
    const result = await Taro.showModal({
      title: '家庭图片空间已满',
      content,
      confirmText: '去家庭管理',
      cancelText: '知道了',
      ...(confirmColor ? { confirmColor } : {})
    })
    if (result.confirm) {
      await Taro.navigateTo({ url: HOUSEHOLD_MANAGEMENT_ROUTE })
    }
  } catch {
    // ignore modal/navigation cancellation
  } finally {
    isQuotaModalOpen = false
  }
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
