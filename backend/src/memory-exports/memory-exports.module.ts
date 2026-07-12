import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { BackgroundJobsModule } from '../background-jobs/background-jobs.module'
import { UploadsModule } from '../uploads/uploads.module'
import { MemoryExportStorageService } from './memory-export-storage.service'
import { MemoryExportCleanupService } from './memory-export-cleanup.service'
import { MemoryExportGeneratorService } from './memory-export-generator.service'
import { MemoryExportRendererService } from './memory-export-renderer.service'
import { MemoryExportsController } from './memory-exports.controller'
import { MemoryExportsService } from './memory-exports.service'

@Module({ imports: [AuthModule, BackgroundJobsModule, UploadsModule], controllers: [MemoryExportsController], providers: [MemoryExportsService, MemoryExportStorageService, MemoryExportCleanupService, MemoryExportGeneratorService, MemoryExportRendererService], exports: [MemoryExportsService, MemoryExportStorageService] })
export class MemoryExportsModule {}
