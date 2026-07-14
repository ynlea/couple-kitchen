import type {
  AuthSessionResponse,
  CreateHouseholdRequest,
  HouseholdSummary,
  JoinHouseholdRequest,
  SessionSummary,
  WechatLoginRequest
} from '../types/auth'
import { apiRequest } from './http'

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

export interface EmailCodeSentResponse {
  expiresInSeconds: number
}

export interface BindEmailResponse {
  email: string
  emailVerifiedAt: string
}

export function sendBindEmailCode (token: string, email: string) {
  return apiRequest<EmailCodeSentResponse>({
    path: '/auth/email/bind/send-code',
    method: 'POST',
    token,
    data: { email }
  })
}

export function confirmBindEmail (
  token: string,
  request: { email: string, code: string, password: string }
) {
  return apiRequest<BindEmailResponse>({
    path: '/auth/email/bind/confirm',
    method: 'POST',
    token,
    data: request
  })
}

export function confirmWebLoginTicket (token: string, ticketId: string) {
  return apiRequest<{ ticketId: string, status: 'confirmed' | 'rejected', rejectReason?: string | null }>({
    path: `/admin/auth/login-ticket/${encodeURIComponent(ticketId)}/confirm`,
    method: 'POST',
    token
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
