export type HouseholdRole = 'owner' | 'member'
export type PlatformRole = 'none' | 'admin'

export interface AuthUserSummary {
  id: string
  nickname: string | null
  avatarUrl: string | null
  email: string | null
  emailVerifiedAt: string | null
  platformRole?: PlatformRole
}

export interface HouseholdSummary {
  id: string
  name: string | null
  role: HouseholdRole
  inviteCode: string
}

export interface SessionFeatureFlags {
  sharingEnabled: boolean
}

export interface SessionSummary {
  user: AuthUserSummary
  household: HouseholdSummary | null
  features?: SessionFeatureFlags
}

export interface AuthSessionResponse extends SessionSummary {
  accessToken: string
}

export interface WechatLoginRequest {
  code?: string
  mockOpenid?: string
  nickname?: string
  avatarUrl?: string
}

export interface CreateHouseholdRequest {
  name?: string
}

export interface JoinHouseholdRequest {
  inviteCode: string
}

export function isSessionSummary (value: unknown): value is SessionSummary {
  if (!value || typeof value !== 'object') return false

  const session = value as Partial<SessionSummary>
  const validFeatures =
    typeof session.features === 'undefined' ||
    (
      Boolean(session.features) &&
      typeof session.features === 'object' &&
      typeof session.features.sharingEnabled === 'boolean'
    )
  return isAuthUserSummary(session.user) &&
    (session.household === null || isHouseholdSummary(session.household)) &&
    validFeatures
}

function isAuthUserSummary (value: unknown): value is AuthUserSummary {
  if (!value || typeof value !== 'object') return false

  const user = value as Partial<AuthUserSummary>
  return typeof user.id === 'string' &&
    (user.nickname === null || typeof user.nickname === 'string') &&
    (user.avatarUrl === null || typeof user.avatarUrl === 'string') &&
    (typeof user.email === 'undefined' || user.email === null || typeof user.email === 'string') &&
    (
      typeof user.emailVerifiedAt === 'undefined' ||
      user.emailVerifiedAt === null ||
      typeof user.emailVerifiedAt === 'string'
    ) &&
    (
      typeof user.platformRole === 'undefined' ||
      user.platformRole === 'none' ||
      user.platformRole === 'admin'
    )
}

function isHouseholdSummary (value: unknown): value is HouseholdSummary {
  if (!value || typeof value !== 'object') return false

  const household = value as Partial<HouseholdSummary>
  return typeof household.id === 'string' &&
    (household.name === null || typeof household.name === 'string') &&
    (household.role === 'owner' || household.role === 'member') &&
    typeof household.inviteCode === 'string'
}
