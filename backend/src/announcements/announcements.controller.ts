import { Controller, Get, Post, Query, Param, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { AuthenticatedUser } from "../auth/types/authenticated-user";
import {
  AnnouncementListResponseDto,
  AnnouncementsQueryDto,
} from "./dto/announcement.dto";
import { AnnouncementsService } from "./announcements.service";

@ApiTags("announcements")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller("announcements")
export class AnnouncementsController {
  constructor(private readonly announcementsService: AnnouncementsService) {}

  @Get()
  @ApiOkResponse({
    description: "Published release announcements visible to the mini-program.",
    type: AnnouncementListResponseDto,
  })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AnnouncementsQueryDto,
  ): Promise<AnnouncementListResponseDto> {
    return this.announcementsService.listPublished(user.id, query);
  }

  @Post(":id/read")
  @ApiOkResponse({ description: "Mark an announcement as read." })
  markRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
  ): Promise<{ read: true }> {
    return this.announcementsService.markRead(user.id, id);
  }
}
