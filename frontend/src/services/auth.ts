import type {
  AuthSessionResponse,
  CreateHouseholdRequest,
  HouseholdSummary,
  JoinHouseholdRequest,
  SessionFeatureFlags,
  SessionSummary,
  WechatLoginRequest
} from '../types/auth'
import { apiRequest } from './http'

export function getPublicConfig () {
  return apiRequest<SessionFeatureFlags>({
    path: '/auth/public-config'
  })
}

export function wechatLogin (request: WechatLoginRequest) {
  return apiRequest<AuthSessionResponse>({
    path: '/auth/wechat-login',
    method: 'POST',
    data: toRequestData(request)
  })
}

export function getCurrentSession (token: string) {
  return apiRequest<SessionSummary>({
    path: '/auth/me',
    token
  })
}

export interface UpdateProfileRequest {
  nickname?: string
  avatarUrl?: string
}

export function updateMyProfile (token: string, request: UpdateProfileRequest) {
  return apiRequest<SessionSummary>({
    path: '/auth/me/profile',
    method: 'PATCH',
    token,
    data: toRequestData(request)
  })
}

export function createHousehold (token: string, request: CreateHouseholdRequest) {
  return apiRequest<HouseholdSummary>({
    path: '/households',
    method: 'POST',
    token,
    data: toRequestData(request)
  })
}

export function joinHousehold (token: string, request: JoinHouseholdRequest) {
  return apiRequest<HouseholdSummary>({
    path: '/households/join',
    method: 'POST',
    token,
    data: toRequestData(request)
  })
}

function toRequestData (value: object) {
  return Object.entries(value).reduce<Record<string, unknown>>((data, [key, entry]) => {
    if (typeof entry !== 'undefined' && entry !== '') {
      data[key] = entry
    }
    return data
  }, {})
}
