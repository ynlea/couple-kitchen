import { Buffer } from 'node:buffer'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException
} from '@nestjs/common'
import { OpenApiKey } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateOpenApiKeyDto, OpenApiKeyCreatedResponseDto, OpenApiKeyResponseDto } from './dto/open-api-key.dto'
import { AuthenticatedOpenClient } from './types/authenticated-open-client'

const OPEN_API_KEY_PREFIX_PATTERN = /^(ck_live_[a-f0-9]{12})_[A-Za-z0-9_-]+$/
const DEFAULT_SCOPES = ['health-cycle:read']
const ALLOWED_SCOPES = new Set([
  'health-cycle:read',
  'household:summary:read',
  'menu:read',
  'orders:read',
  'reviews:read',
  'medicines:read'
])

@Injectable()
export class OpenPlatformKeyService {
  constructor (private readonly prisma: PrismaService) {}

  async listKeys (householdId: string): Promise<OpenApiKeyResponseDto[]> {
    const keys = await this.prisma.openApiKey.findMany({
      where: { householdId },
      orderBy: [
        { createdAt: 'desc' },
        { id: 'asc' }
      ]
    })
    return keys.map(key => this.toKeyResponse(key))
  }

  async createKey (householdId: string, dto: CreateOpenApiKeyDto): Promise<OpenApiKeyCreatedResponseDto> {
    const name = this.normalizeName(dto.name)
    const scopes = this.normalizeScopes(dto.scopes)
    const generated = this.generateOpenApiKey()
    const key = await this.prisma.openApiKey.create({
      data: {
        householdId,
        name,
        keyPrefix: generated.keyPrefix,
        secretHash: this.hashOpenApiKey(generated.openApiKey),
        scopes
      }
    })
    return {
      ...this.toKeyResponse(key),
      openApiKey: generated.openApiKey
    }
  }

  async rotateKey (householdId: string, keyId: string): Promise<OpenApiKeyCreatedResponseDto> {
    const existing = await this.getScopedKeyOrThrow(householdId, keyId)
    const generated = this.generateOpenApiKey()
    const key = await this.prisma.openApiKey.update({
      where: { id: existing.id },
      data: {
        keyPrefix: generated.keyPrefix,
        secretHash: this.hashOpenApiKey(generated.openApiKey),
        isActive: true,
        revokedAt: null,
        lastUsedAt: null
      }
    })
    return {
      ...this.toKeyResponse(key),
      openApiKey: generated.openApiKey
    }
  }

  async revokeKey (householdId: string, keyId: string): Promise<OpenApiKeyResponseDto> {
    await this.getScopedKeyOrThrow(householdId, keyId)
    const key = await this.prisma.openApiKey.update({
      where: { id: keyId },
      data: {
        isActive: false,
        revokedAt: new Date()
      }
    })
    return this.toKeyResponse(key)
  }

  async authenticate (openApiKey: string): Promise<AuthenticatedOpenClient> {
    const keyPrefix = this.extractKeyPrefix(openApiKey)
    const receivedHash = this.hashOpenApiKey(openApiKey)
    const key = await this.prisma.openApiKey.findUnique({
      where: { keyPrefix }
    })

    if (!key || !key.isActive || key.revokedAt || !this.safeEqual(receivedHash, key.secretHash)) {
      throw new UnauthorizedException('Invalid Open Platform API key.')
    }

    await this.prisma.openApiKey.update({
      where: { id: key.id },
      data: { lastUsedAt: new Date() }
    })

    return {
      keyId: key.id,
      householdId: key.householdId,
      scopes: key.scopes
    }
  }

  async recordCall (input: {
    keyId: string
    householdId: string
    method: string
    path: string
    statusCode: number
    durationMs: number
    requestId?: string | null
  }): Promise<void> {
    await this.prisma.openApiCallLog.create({
      data: {
        keyId: input.keyId,
        householdId: input.householdId,
        method: input.method,
        path: input.path,
        statusCode: input.statusCode,
        durationMs: input.durationMs,
        requestId: input.requestId ?? null
      }
    })
  }

  assertScope (client: AuthenticatedOpenClient, scope: string): void {
    if (!client.scopes.includes(scope)) {
      throw new UnauthorizedException('Open Platform API key scope is insufficient.')
    }
  }

  private async getScopedKeyOrThrow (householdId: string, keyId: string): Promise<OpenApiKey> {
    const key = await this.prisma.openApiKey.findFirst({
      where: {
        id: keyId,
        householdId
      }
    })

    if (!key) {
      throw new NotFoundException('Open Platform API key was not found.')
    }

    return key
  }

  private generateOpenApiKey (): { keyPrefix: string, openApiKey: string } {
    const keyPrefix = `ck_live_${randomBytes(6).toString('hex')}`
    return {
      keyPrefix,
      openApiKey: `${keyPrefix}_${randomBytes(24).toString('base64url')}`
    }
  }

  private extractKeyPrefix (openApiKey: string): string {
    const match = OPEN_API_KEY_PREFIX_PATTERN.exec(openApiKey)

    if (!match) {
      throw new UnauthorizedException('Invalid Open Platform API key.')
    }

    return match[1]
  }

  private hashOpenApiKey (openApiKey: string): string {
    return createHash('sha256')
      .update(`${this.getHashPepper()}:${openApiKey}`)
      .digest('hex')
  }

  private getHashPepper (): string {
    const configured = process.env.OPEN_API_KEY_PEPPER || process.env.JWT_SECRET

    if (configured && configured !== 'replace-with-a-long-random-secret') {
      return configured
    }

    if (process.env.NODE_ENV === 'production') {
      throw new InternalServerErrorException('Open Platform key pepper is not configured.')
    }

    return 'local-development-open-platform-key-pepper'
  }

  private safeEqual (received: string, expected: string): boolean {
    const receivedBuffer = Buffer.from(received)
    const expectedBuffer = Buffer.from(expected)

    return receivedBuffer.length === expectedBuffer.length &&
      timingSafeEqual(receivedBuffer, expectedBuffer)
  }

  private normalizeName (name: string): string {
    const normalized = name.trim()

    if (!normalized) {
      throw new BadRequestException('Open Platform API key name is required.')
    }

    return normalized
  }

  private normalizeScopes (scopes: string[] | undefined): string[] {
    const normalized = [...new Set((scopes?.length ? scopes : DEFAULT_SCOPES)
      .map(scope => scope.trim())
      .filter(Boolean))]

    if (!normalized.length || normalized.some(scope => !ALLOWED_SCOPES.has(scope))) {
      throw new BadRequestException('Open Platform API key scopes are invalid.')
    }

    return normalized
  }

  private toKeyResponse (key: OpenApiKey): OpenApiKeyResponseDto {
    return {
      id: key.id,
      name: key.name,
      keyPrefix: key.keyPrefix,
      scopes: key.scopes,
      isActive: key.isActive,
      lastUsedAt: key.lastUsedAt?.toISOString() ?? null,
      revokedAt: key.revokedAt?.toISOString() ?? null,
      createdAt: key.createdAt.toISOString(),
      updatedAt: key.updatedAt.toISOString()
    }
  }
}
