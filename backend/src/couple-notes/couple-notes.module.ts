import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { CoupleNotesController } from './couple-notes.controller'
import { CoupleNotesService } from './couple-notes.service'

@Module({ imports: [AuthModule], controllers: [CoupleNotesController], providers: [CoupleNotesService] })
export class CoupleNotesModule {}
