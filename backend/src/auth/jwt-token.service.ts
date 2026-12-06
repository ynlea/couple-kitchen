import { Buffer } from 'node:buffer'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { Injectable, InternalServerErrorException, UnauthorizedException } from '@nestjs/common'

interface AccessTokenInput {
  sub: string
  openid: string
}

interface WebUserTokenInput {
  sub: string
  openid: string
}

interface RecipeShareTokenInput {
  dishId: string
  householdId: string
}

interface AccessTokenPayload extends AccessTokenInput {
  type: 'access'
  iat: number
  exp: number
}

interface WebUserTokenPayload extends WebUserTokenInput {
  type: 'web-user'
  iat: number
  exp: number
}

export interface RecipeShareTokenPayload extends RecipeShareTokenInput {
  type: 'recipe-share'
  iat: number
  exp: number
}

type SignedTokenPayload =
  | AccessTokenPayload
  | WebUserTokenPayload
  | RecipeShareTokenPayload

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

  signWebUserToken (input: WebUserTokenInput): string {
    const now = Math.floor(Date.now() / 1000)
    const payload: WebUserTokenPayload = {
      ...input,
      type: 'web-user',
      iat: now,
      exp: now + this.getAccessTokenTtlSeconds()
    }

    return this.sign(payload)
  }

  /** 签发菜谱临时分享令牌，仅用于免登录只读预览单道菜谱，不具备任何账号鉴权能力。 */
  signRecipeShareToken (input: RecipeShareTokenInput): { token: string, expiresAt: string } {
    const now = Math.floor(Date.now() / 1000)
    const exp = now + this.getRecipeShareTokenTtlSeconds()
    const payload: RecipeShareTokenPayload = {
      ...input,
      type: 'recipe-share',
      iat: now,
      exp
    }

    return {
      token: this.sign(payload),
      expiresAt: new Date(exp * 1000).toISOString()
    }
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

  verifyWebUserToken (token: string): WebUserTokenPayload {
    const payload = this.verify(token)
    const now = Math.floor(Date.now() / 1000)

    if (
      payload.type !== 'web-user' ||
      typeof payload.sub !== 'string' ||
      typeof payload.openid !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= now
    ) {
      throw new UnauthorizedException('登录已失效，请重新登录')
    }

    return payload as WebUserTokenPayload
  }

  /** 同时校验网页后台令牌与小程序访问令牌，供两端共用管理接口。 */
  verifyAdminBearerToken (token: string): AccessTokenPayload | WebUserTokenPayload {
    const payload = this.verify(token)
    const now = Math.floor(Date.now() / 1000)

    if (
      (payload.type !== 'web-user' && payload.type !== 'access') ||
      typeof payload.sub !== 'string' ||
      typeof payload.openid !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= now
    ) {
      throw new UnauthorizedException('登录已失效，请重新登录')
    }

    return payload as AccessTokenPayload | WebUserTokenPayload
  }

  verifyRecipeShareToken (token: string): RecipeShareTokenPayload {
    const payload = this.verify(token)
    const now = Math.floor(Date.now() / 1000)

    if (
      payload.type !== 'recipe-share' ||
      typeof payload.dishId !== 'string' ||
      !payload.dishId.trim() ||
      typeof payload.householdId !== 'string' ||
      !payload.householdId.trim() ||
      typeof payload.exp !== 'number' ||
      payload.exp <= now
    ) {
      throw new UnauthorizedException('分享链接无效或已过期')
    }

    return payload as RecipeShareTokenPayload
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

  private getRecipeShareTokenTtlSeconds (): number {
    const configured = Number(process.env.RECIPE_SHARE_TOKEN_TTL_SECONDS)

    if (Number.isFinite(configured) && configured > 0) {
      return configured
    }

    return 7 * 24 * 60 * 60
  }
}
