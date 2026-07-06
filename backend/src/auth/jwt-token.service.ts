import { Buffer } from 'node:buffer'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { Injectable, InternalServerErrorException, UnauthorizedException } from '@nestjs/common'

interface AccessTokenInput {
  sub: string
  openid: string
}

interface WebAdminTokenInput {
  householdId: string
}

interface AccessTokenPayload extends AccessTokenInput {
  type: 'access'
  iat: number
  exp: number
}

interface WebAdminTokenPayload extends WebAdminTokenInput {
  type: 'web-admin'
  iat: number
  exp: number
}

type SignedTokenPayload = AccessTokenPayload | WebAdminTokenPayload

@Injectable()
export class JwtTokenService {
  signAccessToken (input: AccessTokenInput): string {
    const now = Math.floor(Date.now() / 1000)
    const payload: AccessTokenPayload = {
      ...input,
      type: 'access',
      iat: now,
      exp: now + this.getAccessTokenTtlSeconds()
    }

    return this.sign(payload)
  }

  signWebAdminToken (input: WebAdminTokenInput): string {
    const now = Math.floor(Date.now() / 1000)
    const payload: WebAdminTokenPayload = {
      ...input,
      type: 'web-admin',
      iat: now,
      exp: now + this.getAccessTokenTtlSeconds()
    }

    return this.sign(payload)
  }

  verifyAccessToken (token: string): AccessTokenPayload {
    const payload = this.verify(token)
    const now = Math.floor(Date.now() / 1000)

    if (
      payload.type !== 'access' ||
      typeof payload.sub !== 'string' ||
      typeof payload.openid !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= now
    ) {
      throw new UnauthorizedException('Invalid or expired access token.')
    }

    return payload as AccessTokenPayload
  }

  verifyWebAdminToken (token: string): WebAdminTokenPayload {
    const payload = this.verify(token)
    const now = Math.floor(Date.now() / 1000)

    if (
      payload.type !== 'web-admin' ||
      typeof payload.householdId !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= now
    ) {
      throw new UnauthorizedException('Invalid or expired Web admin token.')
    }

    return payload as WebAdminTokenPayload
  }

  private sign (payload: SignedTokenPayload): string {
    const header = this.encodeJson({
      alg: 'HS256',
      typ: 'JWT'
    })
    const body = this.encodeJson(payload)
    const signature = this.signParts(header, body)

    return `${header}.${body}.${signature}`
  }

  private verify (token: string): Partial<SignedTokenPayload> {
    const parts = token.split('.')

    if (parts.length !== 3) {
      throw new UnauthorizedException('Invalid access token.')
    }

    const [header, body, signature] = parts
    const expectedSignature = this.signParts(header, body)

    if (!this.safeEqual(signature, expectedSignature)) {
      throw new UnauthorizedException('Invalid access token.')
    }

    try {
      const parsed = JSON.parse(this.decodeBase64Url(body)) as Partial<SignedTokenPayload>
      return parsed
    } catch {
      throw new UnauthorizedException('Invalid access token.')
    }
  }

  private signParts (header: string, body: string): string {
    return createHmac('sha256', this.getJwtSecret())
      .update(`${header}.${body}`)
      .digest('base64url')
  }

  private safeEqual (received: string, expected: string): boolean {
    const receivedBuffer = Buffer.from(received)
    const expectedBuffer = Buffer.from(expected)

    return receivedBuffer.length === expectedBuffer.length &&
      timingSafeEqual(receivedBuffer, expectedBuffer)
  }

  private encodeJson (value: unknown): string {
    return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url')
  }

  private decodeBase64Url (value: string): string {
    return Buffer.from(value, 'base64url').toString('utf8')
  }

  private getJwtSecret (): string {
    const secret = process.env.JWT_SECRET

    if (secret && secret !== 'replace-with-a-long-random-secret') {
      return secret
    }

    if (process.env.NODE_ENV === 'production') {
      throw new InternalServerErrorException('JWT secret is not configured.')
    }

    return 'local-development-jwt-secret'
  }

  private getAccessTokenTtlSeconds (): number {
    const configured = Number(process.env.JWT_ACCESS_TOKEN_TTL_SECONDS)

    if (Number.isFinite(configured) && configured > 0) {
      return configured
    }

    return 7 * 24 * 60 * 60
  }
}
