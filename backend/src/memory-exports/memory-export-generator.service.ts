import { Injectable, OnModuleInit } from '@nestjs/common'
import { BackgroundJob, MemoryExportStatus } from '@prisma/client'
import { clearTimeout, setTimeout } from 'node:timers'
import { BackgroundJobRunnerService } from '../background-jobs/background-job-runner.service'
import { PrismaService } from '../prisma/prisma.service'
import { MemoryExportRendererService } from './memory-export-renderer.service'
import { MemoryExportStorageService } from './memory-export-storage.service'

export const MEMORY_EXPORT_JOB_KIND = 'memory-export.generate'
const MAX_PDF_BYTES = 20 * 1024 * 1024
const DOWNLOAD_TTL_MS = 7 * 24 * 60 * 60 * 1000
const RENDER_TIMEOUT_MS = 60_000

@Injectable()
export class MemoryExportGeneratorService implements OnModuleInit {
  constructor (private readonly prisma: PrismaService, private readonly runner: BackgroundJobRunnerService, private readonly renderer: MemoryExportRendererService, private readonly storage: MemoryExportStorageService) {}
  onModuleInit () { this.runner.register(MEMORY_EXPORT_JOB_KIND, job => this.handle(job)) }

  async handle (job: BackgroundJob) {
    const payload = job.payload as { exportId?: unknown }
    if (typeof payload.exportId !== 'string') throw new Error('invalid_export_payload')
    const value = await this.prisma.memoryExport.findUnique({ where: { id: payload.exportId } })
    if (!value || value.status === MemoryExportStatus.succeeded) return
    await this.prisma.memoryExport.update({ where: { id: value.id }, data: { status: MemoryExportStatus.processing, startedAt: new Date(), errorCode: null } })
    try {
      const records = await this.prisma.journalEvent.findMany({
        where: { householdId: value.householdId, id: { in: value.eventIdsSnapshot } },
        include: { supplements: { orderBy: { createdAt: 'asc' }, include: { images: { orderBy: { sortOrder: 'asc' }, include: { uploadedObject: true } } } } }
      })
      const byId = new Map(records.map(event => [event.id, event]))
      const missing = value.eventIdsSnapshot.filter(id => !byId.has(id))
      const events = value.eventIdsSnapshot.flatMap(id => {
        const event = byId.get(id)
        return event ? [{ id: event.id, kind: event.kind, occurredAt: event.occurredAt, title: event.titleSnapshot, summary: event.summarySnapshot, payload: event.payloadSnapshot, supplements: event.supplements.map(item => ({ note: item.note, imageObjectKeys: item.images.map(image => image.uploadedObject.objectKey) })) }] : []
      })
      const rendered = await this.withTimeout(this.renderer.render({ rangeStart: value.rangeStart, rangeEnd: value.rangeEnd, events }), RENDER_TIMEOUT_MS, 'pdf_render_timeout')
      if (rendered.buffer.length <= 0 || rendered.buffer.length > MAX_PDF_BYTES) throw new Error('pdf_size_limit')
      const objectKey = `households/${value.householdId}/memory-exports/${value.id}.pdf`
      await this.storage.putPdf(objectKey, rendered.buffer)
      await this.prisma.memoryExport.update({ where: { id: value.id }, data: { status: MemoryExportStatus.succeeded, objectKey, fileSize: rendered.buffer.length, warnings: [...missing.map(id => `missing_event:${id}`), ...rendered.warnings].slice(0, 100), expiresAt: new Date(Date.now() + DOWNLOAD_TTL_MS), completedAt: new Date(), errorCode: null } })
    } catch (error) {
      const code = (error instanceof Error ? error.message : 'render_failed').slice(0, 100)
      await this.prisma.memoryExport.update({ where: { id: value.id }, data: { status: MemoryExportStatus.failed, errorCode: code, completedAt: new Date() } })
      throw error
    }
  }

  private withTimeout<T> (promise: Promise<T>, timeoutMs: number, errorCode: string) {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(errorCode)), timeoutMs)
      timer.unref()
      promise.then(value => { clearTimeout(timer); resolve(value) }, error => { clearTimeout(timer); reject(error) })
    })
  }
}
