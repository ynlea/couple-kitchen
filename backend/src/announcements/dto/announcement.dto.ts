import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { ReleaseAnnouncementStatus } from "@prisma/client";
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class AnnouncementsQueryDto {
  @ApiPropertyOptional({
    description: "Only return announcements for this app version.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  version?: string;
}

export class AdminAnnouncementsQueryDto {
  @ApiPropertyOptional({ enum: ReleaseAnnouncementStatus })
  @IsOptional()
  @IsEnum(ReleaseAnnouncementStatus)
  status?: ReleaseAnnouncementStatus;
}

export class CreateAnnouncementDto {
  @ApiProperty({ example: "1.0.1" })
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  version!: string;

  @ApiProperty({ example: "这次更新了什么" })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title!: string;

  @ApiProperty({ example: "新增菜单管理入口，优化健康周期显示。" })
  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  content!: string;
}

export class UpdateAnnouncementDto {
  @ApiPropertyOptional({ example: "1.0.1" })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  version?: string;

  @ApiPropertyOptional({ example: "这次更新了什么" })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title?: string;

  @ApiPropertyOptional({ example: "新增菜单管理入口，优化健康周期显示。" })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  content?: string;
}

export class AnnouncementItemDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  version!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  content!: string;

  @ApiProperty({ enum: ReleaseAnnouncementStatus })
  status!: ReleaseAnnouncementStatus;

  @ApiPropertyOptional({ nullable: true })
  publishedAt!: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: "The current user read time.",
  })
  readAt!: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class AnnouncementListResponseDto {
  @ApiProperty({ type: [AnnouncementItemDto] })
  items!: AnnouncementItemDto[];
}

export class AdminAnnouncementItemDto extends AnnouncementItemDto {
  @ApiProperty()
  createdByUserId!: string;

  @ApiProperty()
  updatedByUserId!: string;

  @ApiPropertyOptional({ nullable: true })
  publishedByUserId!: string | null;
}

export class AdminAnnouncementListResponseDto {
  @ApiProperty({ type: [AdminAnnouncementItemDto] })
  items!: AdminAnnouncementItemDto[];
}
