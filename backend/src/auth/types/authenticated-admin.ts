import { PlatformRole } from '@prisma/client'

export interface AuthenticatedAdmin {
  id: string
  householdId: string
  platformRole: PlatformRole
  nickname: string | null
  avatarUrl: string | null
  email: string | null
}
