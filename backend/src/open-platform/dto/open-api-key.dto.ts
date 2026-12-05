import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsArray, IsOptional, IsString, MaxLength } from 'class-validator'

export class CreateOpenApiKeyDto {
  @ApiProperty({ example: 'Daily Briefing Agent', maxLength: 80 })
  @IsString()
  @MaxLength(80)
  name: string

  @ApiPropertyOptional({
    example: ['health-cycle:read'],
    type: [String]
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  scopes?: string[]
}

export class UpdateOpenApiKeyDto {
  @ApiPropertyOptional({ example: 'Kitchen MCP Agent', maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string

  @ApiPropertyOptional({
    example: ['menu:read', 'recipe:read', 'recipe:write'],
    type: [String]
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  scopes?: string[]
}

export class OpenApiKeyResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  name: string

  @ApiProperty()
  ownerUserId: string

  @ApiPropertyOptional({ nullable: true })
  ownerNickname: string | null

  @ApiProperty()
  keyPrefix: string

  @ApiProperty({ type: [String] })
  scopes: string[]

  @ApiPropertyOptional({ nullable: true })
  lastUsedAt: string | null

  @ApiPropertyOptional({ nullable: true, description: 'Null for legacy hash-only keys that must be recreated.' })
  openApiKey: string | null

  @ApiProperty()
  createdAt: string

  @ApiProperty()
  updatedAt: string
}

export class OpenApiKeyCreatedResponseDto extends OpenApiKeyResponseDto {
  @ApiProperty({ description: 'Plaintext API key, stored encrypted for authenticated admin retrieval.' })
  declare openApiKey: string
}
