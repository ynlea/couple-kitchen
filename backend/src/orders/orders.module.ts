import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { JournalEventsModule } from '../journal-events/journal-events.module'
import { OrdersController } from './orders.controller'
import { OrdersService } from './orders.service'

@Module({
  imports: [AuthModule, JournalEventsModule],
  controllers: [OrdersController],
  providers: [OrdersService]
})
export class OrdersModule {}
