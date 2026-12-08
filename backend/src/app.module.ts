import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { ThrottlerModule } from '@nestjs/throttler'
import { AdminModule } from './admin/admin.module'
import { AnnouncementsModule } from './announcements/announcements.module'
import { AnniversariesModule } from './anniversaries/anniversaries.module'
import { AuthModule } from './auth/auth.module'
import { BackgroundJobsModule } from './background-jobs/background-jobs.module'
import { CoupleNotesModule } from './couple-notes/couple-notes.module'
import { DishReviewsModule } from './dish-reviews/dish-reviews.module'
import { DateWishesModule } from './date-wishes/date-wishes.module'
import { FeatureFlagsModule } from './feature-flags/feature-flags.module'
import { HealthCycleModule } from './health-cycle/health-cycle.module'
import { HealthModule } from './health/health.module'
import { HouseholdsModule } from './households/households.module'
import { JournalEventsModule } from './journal-events/journal-events.module'
import { MenuModule } from './menu/menu.module'
import { MemoryExportsModule } from './memory-exports/memory-exports.module'
import { OpenPlatformModule } from './open-platform/open-platform.module'
import { OrdersModule } from './orders/orders.module'
import { PrismaModule } from './prisma/prisma.module'
import { RecipesModule } from './recipes/recipes.module'
import { RemindersModule } from './reminders/reminders.module'
import { ShoppingListModule } from './shopping-list/shopping-list.module'
import { ToolboxModule } from './toolbox/toolbox.module'
import { UploadsModule } from './uploads/uploads.module'
import { WeeklyJournalsModule } from './weekly-journals/weekly-journals.module'
import { AppThrottlerGuard } from './common/throttling/app-throttler.guard'
import { ThrottlingModule } from './common/throttling/throttling.module'
import {
  resolveAbuseProtectionConfig,
  routeEnablesNamedThrottler,
  THROTTLE_ERROR_MESSAGE,
  THROTTLER_NAME
} from './common/throttling/throttling.constants'

const abuseConfig = resolveAbuseProtectionConfig()

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [
        {
          name: THROTTLER_NAME.DEFAULT,
          ttl: abuseConfig.default.ttl,
          limit: abuseConfig.default.limit
        },
        {
          name: THROTTLER_NAME.AUTH,
          ttl: abuseConfig.auth.ttl,
          limit: abuseConfig.auth.limit,
          // Only enforce the strict auth bucket on routes that opt in via @Throttle.
          skipIf: context => !routeEnablesNamedThrottler(context, THROTTLER_NAME.AUTH)
        },
        {
          name: THROTTLER_NAME.OPENAPI,
          ttl: abuseConfig.openapi.ttl,
          limit: abuseConfig.openapi.limit,
          // OpenAPI key throttling runs after OpenApiKeyGuard via OpenApiThrottlerGuard.
          skipIf: () => true
        }
      ],
      errorMessage: THROTTLE_ERROR_MESSAGE
    }),
    ThrottlingModule,
    FeatureFlagsModule,
    AdminModule,
    AnnouncementsModule,
    AnniversariesModule,
    AuthModule,
    BackgroundJobsModule,
    CoupleNotesModule,
    DishReviewsModule,
    DateWishesModule,
    HealthCycleModule,
    HealthModule,
    HouseholdsModule,
    JournalEventsModule,
    MenuModule,
    MemoryExportsModule,
    OpenPlatformModule,
    OrdersModule,
    PrismaModule,
    RecipesModule,
    RemindersModule,
    ShoppingListModule,
    ToolboxModule,
    UploadsModule,
    WeeklyJournalsModule
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AppThrottlerGuard
    }
  ]
})
export class AppModule {}
