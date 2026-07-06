import { AuthenticatedAdmin } from './authenticated-admin'

export interface AuthenticatedAdminRequest {
  headers: {
    authorization?: string | string[]
  }
  currentAdmin?: AuthenticatedAdmin
}
