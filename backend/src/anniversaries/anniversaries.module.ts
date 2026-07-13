import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { AnniversariesController } from './anniversaries.controller'
import { AnniversariesService } from './anniversaries.service'

@Module({
  imports: [AuthModule],
  controllers: [AnniversariesController],
  providers: [AnniversariesService]
})
export class AnniversariesModule {}
