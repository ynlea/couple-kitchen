import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { StorageQuotaService } from './storage-quota.service'
import { UploadOrphanCleanupService } from './upload-orphan-cleanup.service'
import { UploadsController } from './uploads.controller'
import { UploadsService } from './uploads.service'

@Module({
  imports: [AuthModule],
  controllers: [UploadsController],
  providers: [StorageQuotaService, UploadsService, UploadOrphanCleanupService],
  exports: [UploadsService, StorageQuotaService, UploadOrphanCleanupService]
})
export class UploadsModule {}
