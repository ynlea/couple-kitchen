import { Controller, Get } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'

interface HealthResponse {
  status: 'ok'
  service: 'couple-meal-backend'
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOkResponse({
    description: 'Backend health status.'
  })
  getHealth (): HealthResponse {
    return {
      status: 'ok',
      service: 'couple-meal-backend'
    }
  }
}
