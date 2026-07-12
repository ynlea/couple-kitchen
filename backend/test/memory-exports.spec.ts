import { GoneException } from '@nestjs/common'
import { BackgroundJob, BackgroundJobStatus, JournalEventKind, MemoryExportStatus } from '@prisma/client'
import { Buffer } from 'node:buffer'
import { BackgroundJobRunnerService } from '../src/background-jobs/background-job-runner.service'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { MemoryExportStorageService } from '../src/memory-exports/memory-export-storage.service'
import { MemoryExportGeneratorService } from '../src/memory-exports/memory-export-generator.service'
import { MemoryExportRendererService } from '../src/memory-exports/memory-export-renderer.service'
import { MemoryExportsService } from '../src/memory-exports/memory-exports.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { UploadsService } from '../src/uploads/uploads.service'

describe('MemoryExportsService', () => {
  it('previews only visible journal events in the current household and selected range', async () => {
    const findMany = jest.fn().mockResolvedValue([])
    const service = createService({
      household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) },
      journalEvent: { findMany }
    })

    await service.preview('user-1', { rangeStart: '2026-07-01', rangeEnd: '2026-07-12', kinds: [JournalEventKind.order_completed] })

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        householdId: 'household-1',
        hiddenAt: null,
        occurredAt: {
          gte: new Date('2026-06-30T16:00:00.000Z'),
          lt: new Date('2026-07-12T16:00:00.000Z')
        },
        kind: { in: [JournalEventKind.order_completed] }
      }
    }))
    expect(findMany.mock.calls[0][0].where).not.toHaveProperty('coupleNote')
    expect(findMany.mock.calls[0][0].where).not.toHaveProperty('healthCycleDailyLog')
  })

  it('rejects ranges longer than 366 inclusive calendar days', async () => {
    const service = createService({ household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) } })
    await expect(service.preview('user-1', { rangeStart: '2025-01-01', rangeEnd: '2026-01-02' })).rejects.toThrow('Export range must be between 1 and 366 days.')
  })

  it('rejects a snapshot larger than 500 events', async () => {
    const service = createService({
      household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) },
      journalEvent: { findMany: jest.fn().mockResolvedValue(Array.from({ length: 501 }, (_, index) => ({ id: `event-${index}`, supplements: [] }))) }
    })
    await expect(service.preview('user-1', { rangeStart: '2026-01-01', rangeEnd: '2026-12-31' })).rejects.toThrow('An export can contain at most 500 events.')
  })

  it('freezes ordered event IDs and enqueues generation in the same transaction', async () => {
    const tx = {
      memoryExport: { create: jest.fn().mockResolvedValue(exportRecord()) },
      backgroundJob: { create: jest.fn().mockResolvedValue({ id: 'job-1' }) }
    }
    const prisma = {
      household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) },
      journalEvent: { findMany: jest.fn().mockResolvedValue([{ id: 'event-1', supplements: [] }, { id: 'event-2', supplements: [] }]) },
      $transaction: jest.fn().mockImplementation(callback => callback(tx))
    }
    const service = createService(prisma)

    await service.create('user-1', { rangeStart: '2026-07-01', rangeEnd: '2026-07-12' })

    expect(tx.memoryExport.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ eventIdsSnapshot: ['event-1', 'event-2'] }) }))
    expect(tx.backgroundJob.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ kind: 'memory-export.generate', dedupeKey: 'export-1', payload: { exportId: 'export-1' } }) }))
  })

  it('scopes export detail to both household and requester', async () => {
    const findFirst = jest.fn().mockResolvedValue(null)
    const service = createService({ memoryExport: { findFirst } })

    await expect(service.get('user-1', 'export-other')).rejects.toThrow('Memory export not found.')
    expect(findFirst).toHaveBeenCalledWith({ where: { id: 'export-other', householdId: 'household-1', requesterUserId: 'user-1' } })
  })

  it('rejects an expired download before reading private object storage', async () => {
    const getPdf = jest.fn()
    const service = createService({ memoryExport: { findFirst: jest.fn().mockResolvedValue(exportRecord({ status: MemoryExportStatus.expired, objectKey: 'households/household-1/exports/export-1.pdf' })) } }, { getPdf })

    await expect(service.download('user-1', 'export-1')).rejects.toBeInstanceOf(GoneException)
    expect(getPdf).not.toHaveBeenCalled()
  })
})

describe('MemoryExportGeneratorService', () => {
  it('loads only the frozen household snapshot in snapshot order and stores a private PDF', async () => {
    const updates: Array<Record<string, unknown>> = []
    const prisma = {
      memoryExport: { findUnique: jest.fn().mockResolvedValue(exportRecord()), update: jest.fn().mockImplementation(({ data }) => { updates.push(data); return Promise.resolve({}) }) },
      journalEvent: { findMany: jest.fn().mockResolvedValue([
        renderEvent('event-2', '第二页'), renderEvent('event-1', '第一页')
      ]) }
    }
    const render = jest.fn().mockResolvedValue({ buffer: Buffer.from('%PDF-test'), warnings: [] })
    const putPdf = jest.fn().mockResolvedValue(undefined)
    const service = new MemoryExportGeneratorService(prisma as unknown as PrismaService, {} as BackgroundJobRunnerService, { render } as unknown as MemoryExportRendererService, { putPdf } as unknown as MemoryExportStorageService)

    await service.handle(jobFixture())

    expect(prisma.journalEvent.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { householdId: 'household-1', id: { in: ['event-1', 'event-2'] } } }))
    expect(render.mock.calls[0][0].events.map((event: { id: string }) => event.id)).toEqual(['event-1', 'event-2'])
    expect(putPdf).toHaveBeenCalledWith('households/household-1/memory-exports/export-1.pdf', expect.any(Buffer))
    expect(updates.at(-1)).toEqual(expect.objectContaining({ status: MemoryExportStatus.succeeded, objectKey: 'households/household-1/memory-exports/export-1.pdf' }))
  })

  it('records a recoverable failed state when rendering fails', async () => {
    const update = jest.fn().mockResolvedValue({})
    const prisma = { memoryExport: { findUnique: jest.fn().mockResolvedValue(exportRecord()), update }, journalEvent: { findMany: jest.fn().mockResolvedValue([]) } }
    const service = new MemoryExportGeneratorService(prisma as unknown as PrismaService, {} as BackgroundJobRunnerService, { render: jest.fn().mockRejectedValue(new Error('renderer_unavailable')) } as unknown as MemoryExportRendererService, {} as MemoryExportStorageService)

    await expect(service.handle(jobFixture())).rejects.toThrow('renderer_unavailable')

    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: MemoryExportStatus.failed, errorCode: 'renderer_unavailable' }) }))
  })
})

describe('MemoryExportRendererService', () => {
  const originalFontPath = process.env.PDF_FONT_PATH
  afterEach(() => { process.env.PDF_FONT_PATH = originalFontPath })

  it('renders Chinese, long titles, multiple images, and page breaks into a valid PDF', async () => {
    process.env.PDF_FONT_PATH = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
    const renderer = new MemoryExportRendererService({ getPublicObject: jest.fn().mockResolvedValue({ buffer: png, contentType: 'image/png', size: png.length }) } as unknown as UploadsService)
    const longTitle = '一起记住这个很长很长的中文标题'.repeat(8)
    const events = Array.from({ length: 3 }, (_, index) => ({
      id: `event-${index}`, kind: JournalEventKind.order_completed, occurredAt: new Date(`2026-07-${String(index + 1).padStart(2, '0')}T12:00:00.000Z`), title: longTitle,
      summary: '这是共同生活里的一个片段，也用于验证自动换行与分页。', payload: {},
      supplements: [{ note: '我们想补充的一句话'.repeat(6), imageObjectKeys: index === 0 ? ['image-1', 'image-2'] : [] }]
    }))

    const result = await renderer.render({ rangeStart: new Date('2026-07-01T00:00:00.000Z'), rangeEnd: new Date('2026-08-01T00:00:00.000Z'), events })

    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-')
    expect(result.buffer.length).toBeGreaterThan(10_000)
    expect(result.buffer.toString('latin1').match(/\/Type \/Page\b/g)?.length).toBeGreaterThanOrEqual(4)
    expect(result.warnings).toEqual([])
  })

  it('uses a stable placeholder warning when an image cannot be loaded', async () => {
    process.env.PDF_FONT_PATH = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
    const renderer = new MemoryExportRendererService({ getPublicObject: jest.fn().mockRejectedValue(new Error('missing')) } as unknown as UploadsService)
    const result = await renderer.render({ rangeStart: new Date('2026-07-01T00:00:00.000Z'), rangeEnd: new Date('2026-07-02T00:00:00.000Z'), events: [{ id: 'event-1', kind: JournalEventKind.review_saved, occurredAt: new Date(), title: '评价了一道菜', summary: null, payload: {}, supplements: [{ note: null, imageObjectKeys: ['missing-image'] }] }] })
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-')
    expect(result.warnings).toEqual(['image_unavailable:event-1:0'])
  })
})

function createService (prisma: object, storage: object = {}) {
  return new MemoryExportsService(
    prisma as PrismaService,
    { getCurrentMembershipForUserId: jest.fn().mockResolvedValue({ householdId: 'household-1' }) } as unknown as CurrentSessionService,
    { getPublicUrl: jest.fn(key => `https://assets.example/${String(key)}`) } as unknown as UploadsService,
    storage as MemoryExportStorageService
  )
}

function exportRecord (overrides: Record<string, unknown> = {}) {
  return {
    id: 'export-1', householdId: 'household-1', requesterUserId: 'user-1',
    rangeStart: new Date('2026-06-30T16:00:00.000Z'), rangeEnd: new Date('2026-07-12T16:00:00.000Z'),
    kinds: [JournalEventKind.order_completed], eventIdsSnapshot: ['event-1', 'event-2'], status: MemoryExportStatus.queued,
    objectKey: null, fileSize: null, expiresAt: null, errorCode: null, warnings: [], startedAt: null, completedAt: null,
    createdAt: new Date('2026-07-12T10:00:00.000Z'), updatedAt: new Date('2026-07-12T10:00:00.000Z'), ...overrides
  }
}

function renderEvent (id: string, titleSnapshot: string) {
  return { id, kind: JournalEventKind.order_completed, occurredAt: new Date(), titleSnapshot, summarySnapshot: null, payloadSnapshot: {}, supplements: [] }
}

function jobFixture () {
  return { id: 'job-1', payload: { exportId: 'export-1' }, status: BackgroundJobStatus.processing } as unknown as BackgroundJob
}
