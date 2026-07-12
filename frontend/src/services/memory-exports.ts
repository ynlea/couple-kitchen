import Taro from '@tarojs/taro'
import type { MemoryExport, MemoryExportPreview, MemoryExportSelection } from '../types/memory-export'
import { apiRequest, buildApiUrl } from './http'

export function previewMemoryExport (token: string, selection: MemoryExportSelection) { return apiRequest<MemoryExportPreview>({ path: '/journal/memory-exports/preview', method: 'POST', token, data: { ...selection } }) }
export function createMemoryExport (token: string, selection: MemoryExportSelection) { return apiRequest<MemoryExport>({ path: '/journal/memory-exports', method: 'POST', token, data: { ...selection } }) }
export function listMemoryExports (token: string) { return apiRequest<MemoryExport[]>({ path: '/journal/memory-exports', token }) }
export function retryMemoryExport (token: string, id: string) { return apiRequest<MemoryExport>({ path: `/journal/memory-exports/${id}/retry`, method: 'POST', token }) }
export async function openMemoryExport (token: string, id: string) {
  const result = await Taro.downloadFile({ url: buildApiUrl(`/journal/memory-exports/${id}/download`), header: { Authorization: `Bearer ${token}` } })
  if (result.statusCode < 200 || result.statusCode >= 300) throw new Error('纪念册下载失败')
  await Taro.openDocument({ filePath: result.tempFilePath, fileType: 'pdf', showMenu: true })
}
