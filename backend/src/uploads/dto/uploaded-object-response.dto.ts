import { ApiProperty } from '@nestjs/swagger'

export class UploadedObjectResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  bucket: string

  @ApiProperty()
  objectKey: string

  @ApiProperty()
  url: string

  @ApiProperty()
  contentType: string

  @ApiProperty()
  size: number

  @ApiProperty()
  createdAt: string
}
