import { Buffer } from 'node:buffer'
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException, UnauthorizedException } from '@nestjs/common'
import { OpenApiKey } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateOpenApiKeyDto, OpenApiKeyCreatedResponseDto, OpenApiKeyResponseDto, UpdateOpenApiKeyDto } from './dto/open-api-key.dto'
import { AuthenticatedOpenClient } from './types/authenticated-open-client'

const OPEN_API_KEY_PREFIX_PATTERN = /^(ck_live_[a-f0-9]{12})_[A-Za-z0-9_-]+$/
const DEFAULT_SCOPES = ['health-cycle:read']
const ALLOWED_SCOPES = new Set([
  'health-cycle:read',
  'household:summary:read',
  'menu:read',
  'menu:write',
  'recipe:read',
  'recipe:write',
  'shopping-list:read',
  'shopping-list:write',
  'orders:read',
  'reviews:read',
  'medicines:read',
  'work-task:notify'
])

@Injectable()
export class OpenPlatformKeyService {
  constructor (private readonly prisma: PrismaService) {}

  async listKeys (householdId: string, ownerUserId: string): Promise<OpenApiKeyResponseDto[]> {
    const keys = await this.prisma.openApiKey.findMany({
      where: { householdId, ownerUserId },
      include: { owner: { select: { nickname: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }]
    })
    return keys.map(key => this.toKeyResponse(key))
  }

  async createKey (
    householdId: string,
    ownerUserId: string,
    dto: CreateOpenApiKeyDto
  ): Promise<OpenApiKeyCreatedResponseDto> {
    const membership = await this.prisma.householdMember.findUnique({
      where: { householdId_userId: { householdId, userId: ownerUserId } },
      include: { user: { select: { nickname: true } } }
    })
    if (!membership) throw new BadRequestException('Open Platform key owner must belong to the current household.')
    const generated = this.generateOpenApiKey()
    const key = await this.prisma.openApiKey.create({
      data: {
        householdId,
        ownerUserId,
        name: this.normalizeName(dto.name),
        keyPrefix: generated.keyPrefix,
        secretHash: this.hashOpenApiKey(generated.openApiKey),
        secretCiphertext: this.encryptOpenApiKey(generated.openApiKey),
        scopes: this.normalizeScopes(dto.scopes)
      },
      include: { owner: { select: { nickname: true } } }
    })
    return { ...this.toKeyResponse(key), openApiKey: generated.openApiKey }
  }

  async updateKey (
    householdId: string,
    ownerUserId: string,
    keyId: string,
    dto: UpdateOpenApiKeyDto
  ): Promise<OpenApiKeyResponseDto> {
    if (dto.name === undefined && dto.scopes === undefined) {
      throw new BadRequestException('At least one of name or scopes must be provided.')
    }
    const existing = await this.getOwnedKeyOrThrow(householdId, ownerUserId, keyId)
    const nextName = dto.name === undefined ? existing.name : this.normalizeName(dto.name)
    const nextScopes = dto.scopes === undefined ? existing.scopes : this.normalizeRequiredScopes(dto.scopes)

    const updated = await this.prisma.openApiKey.update({
      where: { id: existing.id },
      data: {
        name: nextName,
        scopes: nextScopes
      },
      include: { owner: { select: { nickname: true } } }
    })
    return this.toKeyResponse(updated)
  }

  async deleteKey (householdId: string, ownerUserId: string, keyId: string): Promise<void> {
    await this.getOwnedKeyOrThrow(householdId, ownerUserId, keyId)
    await this.prisma.openApiKey.delete({ where: { id: keyId } })
  }

  async authenticate (openApiKey: string): Promise<AuthenticatedOpenClient> {
    const keyPrefix = this.extractKeyPrefix(openApiKey)
    const key = await this.prisma.openApiKey.findUnique({ where: { keyPrefix } })
    if (!key || !this.safeEqual(this.hashOpenApiKey(openApiKey), key.secretHash)) {
      throw new UnauthorizedException('Invalid Open Platform API key.')
    }
    const membership = await this.prisma.householdMember.findUnique({
      where: { householdId_userId: { householdId: key.householdId, userId: key.ownerUserId } },
      select: { userId: true }
    })
    if (!membership) throw new UnauthorizedException('Invalid Open Platform API key.')
    await this.prisma.openApiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } })
    return { keyId: key.id, householdId: key.householdId, ownerUserId: key.ownerUserId, keyPrefix: key.keyPrefix, scopes: key.scopes }
  }

  async recordCall (input: { keyId: string, keyPrefix: string, ownerUserId: string, householdId: string, method: string, path: string, statusCode: number, durationMs: number, requestId?: string | null }): Promise<void> {
    await this.prisma.openApiCallLog.create({ data: { ...input, requestId: input.requestId ?? null } })
  }

  assertScope (client: AuthenticatedOpenClient, scope: string): void {
    if (!client.scopes.includes(scope)) throw new UnauthorizedException('Open Platform API key scope is insufficient.')
  }

  hasAllScopes (client: AuthenticatedOpenClient, scopes: readonly string[]): boolean {
    return scopes.every(scope => client.scopes.includes(scope))
  }

  private async getOwnedKeyOrThrow (
    householdId: string,
    ownerUserId: string,
    keyId: string
  ): Promise<OpenApiKey> {
    const key = await this.prisma.openApiKey.findFirst({
      where: { id: keyId, householdId, ownerUserId }
    })
    if (!key) throw new NotFoundException('Open Platform API key was not found.')
    return key
  }

  private generateOpenApiKey () {
    const keyPrefix = `ck_live_${randomBytes(6).toString('hex')}`
    return { keyPrefix, openApiKey: `${keyPrefix}_${randomBytes(24).toString('base64url')}` }
  }

  private extractKeyPrefix (openApiKey: string): string {
    const match = OPEN_API_KEY_PREFIX_PATTERN.exec(openApiKey)
    if (!match) throw new UnauthorizedException('Invalid Open Platform API key.')
    return match[1]
  }

  private hashOpenApiKey (openApiKey: string): string {
    return createHash('sha256').update(`${this.getHashPepper()}:${openApiKey}`).digest('hex')
  }

  private getHashPepper (): string {
    const configured = process.env.OPEN_API_KEY_PEPPER || process.env.JWT_SECRET
    if (configured && configured !== 'replace-with-a-long-random-secret') return configured
    if (process.env.NODE_ENV === 'production') throw new InternalServerErrorException('Open Platform key pepper is not configured.')
    return 'local-development-open-platform-key-pepper'
  }

  private getEncryptionKey (): Buffer {
    const configured = process.env.OPEN_API_KEY_ENCRYPTION_KEY
    if (configured) {
      const value = Buffer.from(configured, 'base64url')
      if (value.length === 32) return value
    }
    if (process.env.NODE_ENV === 'production') throw new InternalServerErrorException('Open Platform key encryption key is not configured.')
    return createHash('sha256').update(`local:${this.getHashPepper()}`).digest()
  }

  private encryptOpenApiKey (openApiKey: string): string {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', this.getEncryptionKey(), iv)
    const encrypted = Buffer.concat([cipher.update(openApiKey, 'utf8'), cipher.final()])
    return `${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${encrypted.toString('base64url')}`
  }

  private decryptOpenApiKey (ciphertext: string | null): string | null {
    if (!ciphertext) return null
    try {
      const [iv, tag, value] = ciphertext.split('.')
      if (!iv || !tag || !value) return null
      const decipher = createDecipheriv('aes-256-gcm', this.getEncryptionKey(), Buffer.from(iv, 'base64url'))
      decipher.setAuthTag(Buffer.from(tag, 'base64url'))
      return Buffer.concat([decipher.update(Buffer.from(value, 'base64url')), decipher.final()]).toString('utf8')
    } catch {
      throw new InternalServerErrorException('Open Platform key cannot be decrypted.')
    }
  }

  private safeEqual (received: string, expected: string): boolean {
    const left = Buffer.from(received)
    const right = Buffer.from(expected)
    return left.length === right.length && timingSafeEqual(left, right)
  }

  private normalizeName (name: string): string {
    const result = name.trim()
    if (!result) throw new BadRequestException('Open Platform API key name is required.')
    return result
  }

  private normalizeScopes (scopes: string[] | undefined): string[] {
    const result = [...new Set((scopes?.length ? scopes : DEFAULT_SCOPES).map(item => item.trim()).filter(Boolean))]
    if (!result.length || result.some(scope => !ALLOWED_SCOPES.has(scope))) throw new BadRequestException('Open Platform API key scopes are invalid.')
    return result
  }

  private normalizeRequiredScopes (scopes: string[]): string[] {
    const result = [...new Set(scopes.map(item => item.trim()).filter(Boolean))]
    if (!result.length || result.some(scope => !ALLOWED_SCOPES.has(scope))) throw new BadRequestException('Open Platform API key scopes are invalid.')
    return result
  }

  private toKeyResponse (key: OpenApiKey & { owner?: { nickname: string | null } }): OpenApiKeyResponseDto {
    return {
      id: key.id,
      name: key.name,
      ownerUserId: key.ownerUserId,
      ownerNickname: key.owner?.nickname ?? null,
      keyPrefix: key.keyPrefix,
      openApiKey: this.decryptOpenApiKey(key.secretCiphertext),
      scopes: key.scopes,
      lastUsedAt: key.lastUsedAt?.toISOString() ?? null,
      createdAt: key.createdAt.toISOString(),
      updatedAt: key.updatedAt.toISOString()
    }
  }
}
