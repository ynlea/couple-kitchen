import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { CurrentAdmin } from "../auth/decorators/current-admin.decorator";
import { PlatformAdminGuard } from "../auth/guards/platform-admin.guard";
import { WebAdminAuthGuard } from "../auth/guards/web-admin-auth.guard";
import { AuthenticatedAdmin } from "../auth/types/authenticated-admin";
import {
  AdminAnnouncementItemDto,
  AdminAnnouncementListResponseDto,
  AdminAnnouncementsQueryDto,
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from "./dto/announcement.dto";
import { AnnouncementsService } from "./announcements.service";

@ApiTags("admin-platform-announcements")
@ApiBearerAuth()
@UseGuards(WebAdminAuthGuard, PlatformAdminGuard)
@Controller("admin/platform/announcements")
export class AdminAnnouncementsController {
  constructor(private readonly announcementsService: AnnouncementsService) {}

  @Get()
  @ApiOkResponse({ type: AdminAnnouncementListResponseDto })
  list(
    @Query() query: AdminAnnouncementsQueryDto,
  ): Promise<AdminAnnouncementListResponseDto> {
    return this.announcementsService.listForAdmin(query);
  }

  @Post()
  @ApiOkResponse({ type: AdminAnnouncementItemDto })
  create(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: CreateAnnouncementDto,
  ): Promise<AdminAnnouncementItemDto> {
    return this.announcementsService.create(admin.id, dto);
  }

  @Patch(":id")
  @ApiOkResponse({ type: AdminAnnouncementItemDto })
  update(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param("id") id: string,
    @Body() dto: UpdateAnnouncementDto,
  ): Promise<AdminAnnouncementItemDto> {
    return this.announcementsService.update(admin.id, id, dto);
  }

  @Post(":id/publish")
  @ApiOkResponse({ type: AdminAnnouncementItemDto })
  publish(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param("id") id: string,
  ): Promise<AdminAnnouncementItemDto> {
    return this.announcementsService.publish(admin.id, id);
  }

  @Post(":id/withdraw")
  @ApiOkResponse({ type: AdminAnnouncementItemDto })
  withdraw(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param("id") id: string,
  ): Promise<AdminAnnouncementItemDto> {
    return this.announcementsService.withdraw(admin.id, id);
  }
}
