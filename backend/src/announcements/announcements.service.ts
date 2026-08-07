import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, ReleaseAnnouncementStatus } from "@prisma/client";
import {
  AdminAnnouncementItemDto,
  AdminAnnouncementListResponseDto,
  AdminAnnouncementsQueryDto,
  AnnouncementItemDto,
  AnnouncementListResponseDto,
  AnnouncementsQueryDto,
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from "./dto/announcement.dto";
import { PrismaService } from "../prisma/prisma.service";

const announcementSelect = {
  id: true,
  version: true,
  title: true,
  content: true,
  status: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  createdByUserId: true,
  updatedByUserId: true,
  publishedByUserId: true,
} satisfies Prisma.ReleaseAnnouncementSelect;

type AnnouncementRecord = Prisma.ReleaseAnnouncementGetPayload<{
  select: typeof announcementSelect;
}>;

@Injectable()
export class AnnouncementsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublished(
    userId: string,
    query: AnnouncementsQueryDto,
  ): Promise<AnnouncementListResponseDto> {
    const where: Prisma.ReleaseAnnouncementWhereInput = {
      status: ReleaseAnnouncementStatus.published,
      ...(query.version ? { version: query.version.trim() } : {}),
    };
    const announcements = await this.prisma.releaseAnnouncement.findMany({
      where,
      orderBy: { publishedAt: "desc" },
      select: announcementSelect,
    });
    const reads =
      announcements.length === 0
        ? []
        : await this.prisma.releaseAnnouncementRead.findMany({
            where: {
              userId,
              announcementId: { in: announcements.map((item) => item.id) },
            },
            select: { announcementId: true, readAt: true },
          });
    const readMap = new Map(
      reads.map((item) => [item.announcementId, item.readAt]),
    );

    return {
      items: announcements.map((item) =>
        this.toItem(item, readMap.get(item.id) ?? null),
      ),
    };
  }

  async listForAdmin(
    query: AdminAnnouncementsQueryDto,
  ): Promise<AdminAnnouncementListResponseDto> {
    const where: Prisma.ReleaseAnnouncementWhereInput = query.status
      ? { status: query.status }
      : {};
    const announcements = await this.prisma.releaseAnnouncement.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      select: announcementSelect,
    });

    return {
      items: announcements.map((item) => this.toAdminItem(item)),
    };
  }

  async create(
    actorUserId: string,
    dto: CreateAnnouncementDto,
  ): Promise<AdminAnnouncementItemDto> {
    const announcement = await this.prisma.releaseAnnouncement.create({
      data: {
        version: dto.version.trim(),
        title: dto.title.trim(),
        content: dto.content.trim(),
        createdByUserId: actorUserId,
        updatedByUserId: actorUserId,
      },
      select: announcementSelect,
    });
    await this.writeAudit(
      actorUserId,
      "create_release_announcement",
      announcement.id,
    );
    return this.toAdminItem(announcement);
  }

  async update(
    actorUserId: string,
    id: string,
    dto: UpdateAnnouncementDto,
  ): Promise<AdminAnnouncementItemDto> {
    const current = await this.findOrThrow(id);
    if (current.status === ReleaseAnnouncementStatus.published) {
      throw new ConflictException("已发布公告不能直接修改，请先撤回。");
    }

    const announcement = await this.prisma.releaseAnnouncement.update({
      where: { id },
      data: {
        ...(dto.version === undefined ? {} : { version: dto.version.trim() }),
        ...(dto.title === undefined ? {} : { title: dto.title.trim() }),
        ...(dto.content === undefined ? {} : { content: dto.content.trim() }),
        updatedByUserId: actorUserId,
      },
      select: announcementSelect,
    });
    await this.writeAudit(
      actorUserId,
      "update_release_announcement",
      announcement.id,
    );
    return this.toAdminItem(announcement);
  }

  async publish(
    actorUserId: string,
    id: string,
  ): Promise<AdminAnnouncementItemDto> {
    const current = await this.findOrThrow(id);
    if (current.status === ReleaseAnnouncementStatus.published) {
      return this.toAdminItem(current);
    }

    const existing = await this.prisma.releaseAnnouncement.findFirst({
      where: {
        id: { not: id },
        version: current.version,
        status: ReleaseAnnouncementStatus.published,
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        `版本 ${current.version} 已有已发布公告，请先撤回旧公告。`,
      );
    }

    const announcement = await this.prisma.releaseAnnouncement.update({
      where: { id },
      data: {
        status: ReleaseAnnouncementStatus.published,
        publishedAt: new Date(),
        publishedByUserId: actorUserId,
        updatedByUserId: actorUserId,
      },
      select: announcementSelect,
    });
    await this.writeAudit(
      actorUserId,
      "publish_release_announcement",
      announcement.id,
    );
    return this.toAdminItem(announcement);
  }

  async withdraw(
    actorUserId: string,
    id: string,
  ): Promise<AdminAnnouncementItemDto> {
    const current = await this.findOrThrow(id);
    if (current.status !== ReleaseAnnouncementStatus.published) {
      return this.toAdminItem(current);
    }

    const announcement = await this.prisma.releaseAnnouncement.update({
      where: { id },
      data: {
        status: ReleaseAnnouncementStatus.withdrawn,
        updatedByUserId: actorUserId,
      },
      select: announcementSelect,
    });
    await this.writeAudit(
      actorUserId,
      "withdraw_release_announcement",
      announcement.id,
    );
    return this.toAdminItem(announcement);
  }

  async markRead(
    userId: string,
    announcementId: string,
  ): Promise<{ read: true }> {
    const announcement = await this.prisma.releaseAnnouncement.findFirst({
      where: {
        id: announcementId,
        status: ReleaseAnnouncementStatus.published,
      },
      select: { id: true },
    });
    if (!announcement) {
      throw new NotFoundException("公告不存在或已撤回。");
    }

    await this.prisma.releaseAnnouncementRead.upsert({
      where: {
        announcementId_userId: {
          announcementId,
          userId,
        },
      },
      create: {
        announcementId,
        userId,
      },
      update: {
        readAt: new Date(),
      },
    });
    return { read: true };
  }

  private async findOrThrow(id: string): Promise<AnnouncementRecord> {
    const announcement = await this.prisma.releaseAnnouncement.findUnique({
      where: { id },
      select: announcementSelect,
    });
    if (!announcement) {
      throw new NotFoundException("公告不存在。");
    }
    return announcement;
  }

  private async writeAudit(
    actorUserId: string,
    action: string,
    announcementId: string,
  ) {
    await this.prisma.platformAdminAuditLog.create({
      data: {
        actorUserId,
        action,
        targetUserId: null,
        fromValue: null,
        toValue: announcementId,
      },
    });
  }

  private toItem(
    item: AnnouncementRecord,
    readAt: Date | null,
  ): AnnouncementItemDto {
    return {
      id: item.id,
      version: item.version,
      title: item.title,
      content: item.content,
      status: item.status,
      publishedAt: item.publishedAt?.toISOString() ?? null,
      readAt: readAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  }

  private toAdminItem(item: AnnouncementRecord): AdminAnnouncementItemDto {
    return {
      ...this.toItem(item, null),
      createdByUserId: item.createdByUserId,
      updatedByUserId: item.updatedByUserId,
      publishedByUserId: item.publishedByUserId,
    };
  }
}
