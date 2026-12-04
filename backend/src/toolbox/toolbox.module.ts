import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { UploadsModule } from '../uploads/uploads.module'
import { ToolboxMedicinesController } from './toolbox-medicines.controller'
import { ToolboxMedicinesService } from './toolbox-medicines.service'
import { ToolboxSkyWingsController } from './toolbox-sky-wings.controller'
import { ToolboxSkyWingsService } from './toolbox-sky-wings.service'

@Module({
  imports: [AuthModule, UploadsModule],
  controllers: [ToolboxMedicinesController, ToolboxSkyWingsController],
  providers: [ToolboxMedicinesService, ToolboxSkyWingsService],
  exports: [ToolboxMedicinesService, ToolboxSkyWingsService]
})
export class ToolboxModule {}
