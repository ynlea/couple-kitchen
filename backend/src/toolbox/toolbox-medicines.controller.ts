import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import {
  AdjustMedicineStockDto,
  CreateMedicineDto,
  MedicineCalculatorQueryDto,
  MedicineCalculatorResponseDto,
  MedicineResponseDto,
  UpdateMedicineDto
} from './dto/medicine.dto'
import { ToolboxMedicinesService } from './toolbox-medicines.service'

@ApiTags('toolbox')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('toolbox/medicines')
export class ToolboxMedicinesController {
  constructor (private readonly medicinesService: ToolboxMedicinesService) {}

  @Get('calculator')
  @ApiOkResponse({
    description: 'Server-calculated medicine inventory and purchase-plan view for the current household.',
    type: MedicineCalculatorResponseDto
  })
  getCalculator (
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: MedicineCalculatorQueryDto
  ): Promise<MedicineCalculatorResponseDto> {
    return this.medicinesService.getCalculator(user.id, query.targetDays)
  }

  @Get()
  @ApiOkResponse({
    description: 'Active medicines for the current household.',
    type: [MedicineResponseDto]
  })
  listMedicines (@CurrentUser() user: AuthenticatedUser): Promise<MedicineResponseDto[]> {
    return this.medicinesService.listMedicines(user.id)
  }

  @Post()
  @ApiCreatedResponse({
    description: 'Created a medicine for the current household.',
    type: MedicineResponseDto
  })
  createMedicine (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateMedicineDto
  ): Promise<MedicineResponseDto> {
    return this.medicinesService.createMedicine(user.id, dto)
  }

  @Patch(':medicineId')
  @ApiOkResponse({
    description: 'Updated a medicine for the current household.',
    type: MedicineResponseDto
  })
  updateMedicine (
    @CurrentUser() user: AuthenticatedUser,
    @Param('medicineId') medicineId: string,
    @Body() dto: UpdateMedicineDto
  ): Promise<MedicineResponseDto> {
    return this.medicinesService.updateMedicine(user.id, medicineId, dto)
  }

  @Post(':medicineId/adjust-stock')
  @ApiOkResponse({
    description: 'Adjusted medicine stock and reset the baseline date.',
    type: MedicineResponseDto
  })
  adjustStock (
    @CurrentUser() user: AuthenticatedUser,
    @Param('medicineId') medicineId: string,
    @Body() dto: AdjustMedicineStockDto
  ): Promise<MedicineResponseDto> {
    return this.medicinesService.adjustStock(user.id, medicineId, dto)
  }

  @Post(':medicineId/archive')
  @ApiOkResponse({
    description: 'Archived a medicine for the current household.',
    type: MedicineResponseDto
  })
  archiveMedicine (
    @CurrentUser() user: AuthenticatedUser,
    @Param('medicineId') medicineId: string
  ): Promise<MedicineResponseDto> {
    return this.medicinesService.archiveMedicine(user.id, medicineId)
  }
}
