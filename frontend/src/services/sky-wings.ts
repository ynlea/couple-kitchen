import { apiRequest } from './http'

export type SkyWingHistoryKindPayload = 'run' | 'reset' | 'adjust'
export type SkyWingsImportMode = 'upload_if_empty' | 'merge' | 'replace'
export type SkyWingsImportOutcome = 'uploaded' | 'merged' | 'replaced' | 'conflict'

export interface SkyWingAccountPayload {
  id: string
  name: string
  baseWings: number
  collectedChildIds: string[]
  createdAt: number
  updatedAt: number
}

export interface SkyWingHistoryEntryPayload {
  id: string
  kind: SkyWingHistoryKindPayload
  label: string
  createdAt: number
  accountIds?: string[]
  accountNames?: string[]
  detail?: string
  accounts: SkyWingAccountPayload[]
}

export interface SkyWingsLastUpdatedByResponse {
  id: string
  nickname: string | null
}

export interface SkyWingsStateResponse {
  exists: boolean
  version: number
  accounts: SkyWingAccountPayload[]
  history: SkyWingHistoryEntryPayload[]
  lastUpdatedBy: SkyWingsLastUpdatedByResponse | null
  updatedAt: string | null
}

export interface SaveSkyWingsStateRequest {
  accounts: SkyWingAccountPayload[]
  history: SkyWingHistoryEntryPayload[]
  expectedVersion?: number
}

export interface ImportSkyWingsStateRequest {
  mode: SkyWingsImportMode
  accounts: SkyWingAccountPayload[]
  history?: SkyWingHistoryEntryPayload[]
}

export interface ImportSkyWingsResponse {
  outcome: SkyWingsImportOutcome
  state: SkyWingsStateResponse
}

export function getSkyWingsState (token: string) {
  return apiRequest<SkyWingsStateResponse>({
    path: '/toolbox/sky-wings',
    token
  })
}

export function saveSkyWingsState (token: string, data: SaveSkyWingsStateRequest) {
  return apiRequest<SkyWingsStateResponse>({
    path: '/toolbox/sky-wings',
    method: 'PUT',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function importSkyWingsState (token: string, data: ImportSkyWingsStateRequest) {
  return apiRequest<ImportSkyWingsResponse>({
    path: '/toolbox/sky-wings/import',
    method: 'POST',
    token,
    data: data as unknown as Record<string, unknown>
  })
}
