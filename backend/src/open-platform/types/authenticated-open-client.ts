export interface AuthenticatedOpenClient {
  keyId: string
  householdId: string
  ownerUserId: string
  keyPrefix: string
  scopes: string[]
}
