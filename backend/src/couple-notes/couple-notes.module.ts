import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { RemindersModule } from '../reminders/reminders.module'
import { CoupleNotesController } from './couple-notes.controller'
import { CoupleNotesService } from './couple-notes.service'

@Module({
  imports: [AuthModule, RemindersModule],
  controllers: [CoupleNotesController],
  providers: [CoupleNotesService]
})
export class CoupleNotesModule {}
