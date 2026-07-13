import { Module } from '@nestjs/common'
import { AdminModule } from './admin/admin.module'
import { AnniversariesModule } from './anniversaries/anniversaries.module'
import { AuthModule } from './auth/auth.module'
import { BackgroundJobsModule } from './background-jobs/background-jobs.module'
import { CoupleNotesModule } from './couple-notes/couple-notes.module'
import { DishReviewsModule } from './dish-reviews/dish-reviews.module'
import { DateWishesModule } from './date-wishes/date-wishes.module'
import { HealthCycleModule } from './health-cycle/health-cycle.module'
import { HealthModule } from './health/health.module'
import { HouseholdsModule } from './households/households.module'
import { JournalEventsModule } from './journal-events/journal-events.module'
import { MenuModule } from './menu/menu.module'
import { MemoryExportsModule } from './memory-exports/memory-exports.module'
import { OpenPlatformModule } from './open-platform/open-platform.module'
import { OrdersModule } from './orders/orders.module'
import { PrismaModule } from './prisma/prisma.module'
import { RemindersModule } from './reminders/reminders.module'
import { ToolboxModule } from './toolbox/toolbox.module'
import { UploadsModule } from './uploads/uploads.module'
import { WeeklyJournalsModule } from './weekly-journals/weekly-journals.module'

@Module({
  imports: [
    AdminModule,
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
    RemindersModule,
    ToolboxModule,
    UploadsModule,
    WeeklyJournalsModule
  ]
})
export class AppModule {}
