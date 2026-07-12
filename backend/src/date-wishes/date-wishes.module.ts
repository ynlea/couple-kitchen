import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { JournalEventsModule } from '../journal-events/journal-events.module'
import { DateWishesController } from './date-wishes.controller'
import { DateWishesService } from './date-wishes.service'

@Module({
  imports: [AuthModule, JournalEventsModule],
  controllers: [DateWishesController],
  providers: [DateWishesService]
})
export class DateWishesModule {}
