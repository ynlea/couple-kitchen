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

export class MenuDishImageResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  imageUrl: string

  @ApiProperty()
  sortOrder: number
}

export class MenuDishDetailResponseDto extends MenuDishResponseDto {
  @ApiProperty({ type: [MenuDishImageResponseDto] })
  images: MenuDishImageResponseDto[]
}

export class MenuCategoryResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  name: string

  @ApiProperty({ type: [MenuDishResponseDto] })
  dishes: MenuDishResponseDto[]
}
