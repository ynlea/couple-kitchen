import { ApiPropertyOptional } from '@nestjs/swagger'
import { OrderStatus } from '@prisma/client'
import { IsEnum, IsIn, IsOptional } from 'class-validator'

export type OrderListScope = 'active' | 'history' | 'all'

export class OrderQueryDto {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus

  @ApiPropertyOptional({ enum: ['active', 'history', 'all'] })
  @IsOptional()
  @IsIn(['active', 'history', 'all'])
  scope?: OrderListScope
}
