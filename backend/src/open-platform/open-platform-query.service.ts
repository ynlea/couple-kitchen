import { Injectable } from '@nestjs/common'
import { DailyBriefingResponseDto } from '../health-cycle/dto/health-cycle.dto'
import { HealthCycleService } from '../health-cycle/health-cycle.service'

@Injectable()
export class OpenPlatformQueryService {
  constructor (private readonly healthCycleService: HealthCycleService) {}

  getHealthCycleDailyBriefing (
    householdId: string,
    date?: string
  ): Promise<DailyBriefingResponseDto> {
    return this.healthCycleService.getDailyBriefingForHousehold(householdId, date)
  }
}

