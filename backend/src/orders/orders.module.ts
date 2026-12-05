import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { JournalEventsModule } from '../journal-events/journal-events.module'
import { RecipesModule } from '../recipes/recipes.module'
import { OrdersController } from './orders.controller'
import { OrdersService } from './orders.service'

@Module({
  imports: [AuthModule, JournalEventsModule, RecipesModule],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService]
})
export class OrdersModule {}
