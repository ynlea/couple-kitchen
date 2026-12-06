import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { UploadsModule } from '../uploads/uploads.module'
import { HouseholdsController } from './households.controller'
import { HouseholdsService } from './households.service'

@Module({
  imports: [AuthModule, UploadsModule],
  controllers: [HouseholdsController],
  providers: [HouseholdsService],
  exports: [HouseholdsService]
})
export class HouseholdsModule {}
