import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { SaveNotificationSubscriptionGrantDto } from './dto/notification-subscription.dto'
import { NotificationsService } from './notifications.service'

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor (private readonly notifications: NotificationsService) {}

  @Get('subscriptions/:kind/config')
  config (@Param('kind') kind: string) {
    return this.notifications.getTemplateConfig(kind)
  }

  @Post('subscriptions/:kind/grant')
  grant (@CurrentUser() user: AuthenticatedUser, @Param('kind') kind: string, @Body() dto: SaveNotificationSubscriptionGrantDto) {
    return this.notifications.saveGrant(user.id, kind, dto.status)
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
