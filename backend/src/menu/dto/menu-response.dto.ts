import { ApiProperty } from '@nestjs/swagger'

export class MenuDishResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  name: string

  @ApiProperty()
  description: string

  @ApiProperty()
  imageUrl: string

  @ApiProperty({ type: [String] })
  tags: string[]
}

export class MenuCategoryResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  name: string

  @ApiProperty({ type: [MenuDishResponseDto] })
  dishes: MenuDishResponseDto[]
}
