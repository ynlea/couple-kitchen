import { ApiProperty } from '@nestjs/swagger'
import { IsDateString, IsString, MaxLength } from 'class-validator'

export class WorkTaskCompletionDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MaxLength(120)
  taskId: string

  @ApiProperty({ maxLength: 20 })
  @IsString()
  @MaxLength(20)
  taskName: string

  @ApiProperty()
  @IsDateString()
  startedAt: string

  @ApiProperty()
  @IsDateString()
  finishedAt: string

  @ApiProperty({ maxLength: 20 })
  @IsString()
  @MaxLength(20)
  tip: string
}
