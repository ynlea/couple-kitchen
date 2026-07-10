import { AuthenticatedOpenClient } from './authenticated-open-client'

export interface AuthenticatedOpenClientRequest {
  headers: {
    authorization?: string | string[]
  }
  method?: string
  originalUrl?: string
  url?: string
  currentOpenClient?: AuthenticatedOpenClient
}

