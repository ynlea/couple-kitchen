import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { UploadsModule } from '../uploads/uploads.module'
import { ToolboxMedicinesController } from './toolbox-medicines.controller'
import { ToolboxMedicinesService } from './toolbox-medicines.service'

@Module({
  imports: [AuthModule, UploadsModule],
  controllers: [ToolboxMedicinesController],
  providers: [ToolboxMedicinesService],
  exports: [ToolboxMedicinesService]
})
export class ToolboxModule {}
