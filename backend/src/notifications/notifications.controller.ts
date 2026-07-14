import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { SyncNotificationPreferencesDto, UpdateNotificationPreferencesDto } from './dto/notification-preference.dto'
import {
  SaveNotificationSubscriptionGrantDto,
  SaveNotificationSubscriptionGrantsDto
} from './dto/notification-subscription.dto'
import { NotificationPreferencesService } from './notification-preferences.service'
import { NotificationsService } from './notifications.service'

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor (
    private readonly notifications: NotificationsService,
    private readonly preferences: NotificationPreferencesService
  ) {}

  @Get('preferences')
  getPreferences (@CurrentUser() user: AuthenticatedUser) {
    return this.preferences.getPreferences(user.id)
  }

  @Patch('preferences')
  updatePreferences (@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateNotificationPreferencesDto) {
    return this.preferences.updatePreferences(user.id, dto)
  }

  @Post('preferences/sync')
  syncPreferences (@CurrentUser() user: AuthenticatedUser, @Body() dto: SyncNotificationPreferencesDto) {
    return this.preferences.syncPreferences(user.id, dto)
  }

  @Get('subscriptions/:kind/config')
  config (@Param('kind') kind: string) {
    return this.notifications.getTemplateConfig(kind)
  }

  @Post('subscriptions/:kind/grant')
  grant (@CurrentUser() user: AuthenticatedUser, @Param('kind') kind: string, @Body() dto: SaveNotificationSubscriptionGrantDto) {
    return this.notifications.saveGrant(user.id, kind, dto.status)
  }

  @Post('subscriptions/grants')
  grants (@CurrentUser() user: AuthenticatedUser, @Body() dto: SaveNotificationSubscriptionGrantsDto) {
    return this.notifications.saveGrants(user.id, dto.items)
  }

  @Post('subscriptions/:kind/test')
  test (@CurrentUser() user: AuthenticatedUser, @Param('kind') kind: string) {
    return this.notifications.sendTest(user.id, kind)
  }

  @Get('in-app')
  listInApp (@CurrentUser() user: AuthenticatedUser) {
    return this.notifications.listInApp(user.id)
  }
}
