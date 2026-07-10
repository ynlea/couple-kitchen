import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { ArrayMaxSize, IsArray, IsOptional, IsString, MaxLength } from 'class-validator'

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
  @ArrayMaxSize(10)
  @IsString({ each: true })
  scopes?: string[]
}

export class OpenApiKeyResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  name: string

  @ApiProperty()
  keyPrefix: string

  @ApiProperty({ type: [String] })
  scopes: string[]

  @ApiProperty()
  isActive: boolean

  @ApiPropertyOptional({ nullable: true })
  lastUsedAt: string | null

  @ApiPropertyOptional({ nullable: true })
  revokedAt: string | null

  @ApiProperty()
  createdAt: string

  @ApiProperty()
  updatedAt: string
}

export class OpenApiKeyCreatedResponseDto extends OpenApiKeyResponseDto {
  @ApiProperty({
    description: 'Plaintext API key. Returned only once after create or rotate.'
  })
  openApiKey: string
}

