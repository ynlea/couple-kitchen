import { Controller, Get } from '@nestjs/common'
import { ApiOkResponse, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger'
import { resolveAppVersionInfo } from './app-version'

class HealthResponseDto {
  @ApiProperty({ example: 'ok' })
  status!: 'ok'

  @ApiProperty({ example: 'couple-meal-backend' })
  service!: 'couple-meal-backend'

  @ApiProperty({ example: '1.0.0' })
  version!: string

  @ApiPropertyOptional({ example: '4ee9ff3' })
  gitSha?: string

  @ApiPropertyOptional({ example: '2026-07-18T04:00:00.000Z' })
  builtAt?: string
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOkResponse({
    description: 'Backend health status.',
    type: HealthResponseDto
  })
  getHealth (): HealthResponseDto {
    const info = resolveAppVersionInfo()
    return {
      status: 'ok',
      service: 'couple-meal-backend',
      version: info.version,
      ...(info.gitSha ? { gitSha: info.gitSha } : {}),
      ...(info.builtAt ? { builtAt: info.builtAt } : {})
    }
  }
}
