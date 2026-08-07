import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AdminAnnouncementsController } from "./admin-announcements.controller";
import { AnnouncementsController } from "./announcements.controller";
import { AnnouncementsService } from "./announcements.service";

@Module({
  imports: [AuthModule],
  controllers: [AnnouncementsController, AdminAnnouncementsController],
  providers: [AnnouncementsService],
})
export class AnnouncementsModule {}
