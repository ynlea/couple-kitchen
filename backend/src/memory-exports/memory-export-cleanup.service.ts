import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { MemoryExportStatus } from '@prisma/client'
import { clearInterval, setInterval } from 'node:timers'
import { PrismaService } from '../prisma/prisma.service'
import { MemoryExportStorageService } from './memory-export-storage.service'

@Injectable()
export class MemoryExportCleanupService implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | null = null
  constructor (private readonly prisma: PrismaService, private readonly storage: MemoryExportStorageService) {}
  onModuleInit () { this.timer = setInterval(() => { void this.cleanup() }, 60 * 60 * 1000); this.timer.unref(); void this.cleanup() }
  onModuleDestroy () { if (this.timer) clearInterval(this.timer) }

  async cleanup (now = new Date()) {
    const exports = await this.prisma.memoryExport.findMany({
      where: { objectKey: { not: null }, OR: [{ status: MemoryExportStatus.expired }, { status: MemoryExportStatus.succeeded, expiresAt: { lte: now } }] },
      select: { id: true, objectKey: true }, take: 50
    })
    for (const item of exports) {
      if (!item.objectKey) continue
      try {
        await this.storage.remove(item.objectKey)
        await this.prisma.memoryExport.update({ where: { id: item.id }, data: { status: MemoryExportStatus.expired, objectKey: null } })
      } catch {
        // Keep the key so the next bounded cleanup pass can retry safely.
      }
    }
  }
}
