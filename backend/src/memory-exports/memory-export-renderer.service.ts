import { Injectable } from '@nestjs/common'
import { JournalEventKind, Prisma } from '@prisma/client'
import { Buffer } from 'node:buffer'
import { existsSync } from 'node:fs'
import { clearTimeout, setTimeout } from 'node:timers'
import PDFDocument from 'pdfkit'
import { UploadsService } from '../uploads/uploads.service'

type PdfDocumentInstance = InstanceType<typeof PDFDocument>

export interface MemoryExportRenderEvent {
  id: string
  kind: JournalEventKind
  occurredAt: Date
  title: string
  summary: string | null
  payload: Prisma.JsonValue
  supplements: Array<{ note: string | null; imageObjectKeys: string[] }>
}

export interface MemoryExportRenderInput {
  rangeStart: Date
  rangeEnd: Date
  events: MemoryExportRenderEvent[]
}

interface LoadedImage { eventId: string; index: number; buffer: Buffer }

const FONT_CANDIDATES = [
  '/usr/share/fonts/noto/NotoSansCJK-Regular.ttc',
  '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
  '/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc'
]
const IMAGE_TIMEOUT_MS = 5_000
const MAX_IMAGES = 120
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const MAX_TOTAL_IMAGE_BYTES = 40 * 1024 * 1024
const PAGE_BOTTOM = 770

const KIND_LABELS: Record<JournalEventKind, string> = {
  order_completed: '一起吃饭',
  review_saved: '菜品评价',
  wish_completed: '约会愿望',
  anniversary: '纪念日'
}

@Injectable()
export class MemoryExportRendererService {
  constructor (private readonly uploads: UploadsService) {}

  async render (input: MemoryExportRenderInput): Promise<{ buffer: Buffer; warnings: string[] }> {
    const fontPath = this.resolveFontPath()
    const loaded = await this.loadImages(input.events)
    const byEvent = new Map<string, LoadedImage[]>()
    loaded.images.forEach(image => byEvent.set(image.eventId, [...(byEvent.get(image.eventId) ?? []), image]))

    const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true, info: { Title: '我们的纪念册', Author: 'Couple Kitchen' } })
    const chunks: Buffer[] = []
    doc.on('data', chunk => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
    const completed = new Promise<Buffer>((resolve, reject) => {
      doc.once('end', () => resolve(Buffer.concat(chunks)))
      doc.once('error', reject)
    })

    doc.registerFont('journal', fontPath, process.env.PDF_FONT_FAMILY ?? 'NotoSansCJKsc-Regular')
    doc.font('journal')
    this.renderCover(doc, input)
    input.events.forEach((event, index) => this.renderEvent(doc, event, byEvent.get(event.id) ?? [], index + 1))
    this.renderPageNumbers(doc)
    doc.end()
    return { buffer: await completed, warnings: loaded.warnings }
  }

  private renderCover (doc: PdfDocumentInstance, input: MemoryExportRenderInput) {
    doc.rect(0, 0, doc.page.width, doc.page.height).fill('#fff9fa')
    doc.fillColor('#b85d78').fontSize(15).text('OUR MEMORY BOOK', 48, 140, { align: 'center', characterSpacing: 1 })
    doc.fillColor('#4f3540').fontSize(34).text('我们的纪念册', 48, 185, { align: 'center' })
    doc.moveDown(0.7).fillColor('#846b74').fontSize(13).text(`${this.formatDate(input.rangeStart)} - ${this.formatInclusiveEnd(input.rangeEnd)}`, { align: 'center' })
    doc.roundedRect(88, 310, 419, 170, 8).fillAndStroke('#fffdfb', '#edced6')
    doc.fillColor('#4f3540').fontSize(19).text(`${input.events.length} 个共同片段`, 112, 342, { align: 'center', width: 371 })
    const counts = Object.values(JournalEventKind).map(kind => `${KIND_LABELS[kind]} ${input.events.filter(event => event.kind === kind).length}`).join('   ')
    doc.fillColor('#846b74').fontSize(11).text(counts, 112, 392, { align: 'center', width: 371, lineGap: 8 })
    doc.fillColor('#b85d78').fontSize(16).text('✿', 48, 555, { align: 'center' })
    doc.fillColor('#9d8790').fontSize(10).text('把一起经过的日子，轻轻装订在这里。', 48, 590, { align: 'center' })
  }

  private renderEvent (doc: PdfDocumentInstance, event: MemoryExportRenderEvent, images: LoadedImage[], sequence: number) {
    doc.addPage({ size: 'A4', margin: 48 })
    doc.rect(0, 0, doc.page.width, doc.page.height).fill('#fffdfb')
    doc.fillColor('#b85d78').fontSize(10).text(`${String(sequence).padStart(2, '0')}  ${KIND_LABELS[event.kind]}`, 48, 48)
    doc.fillColor('#4f3540').fontSize(23).text(event.title, 48, 76, { width: 499, lineGap: 4 })
    doc.fillColor('#9d8790').fontSize(10).text(this.formatDate(event.occurredAt), 48, doc.y + 8)
    if (event.summary) {
      this.ensureSpace(doc, 70)
      doc.fillColor('#6f5862').fontSize(12).text(event.summary, 48, doc.y + 18, { width: 499, lineGap: 5 })
    }
    event.supplements.forEach(supplement => {
      if (supplement.note) {
        const boxHeight = Math.min(120, doc.heightOfString(supplement.note, { width: 459, lineGap: 4 }) + 28)
        this.ensureSpace(doc, boxHeight + 22)
        const boxY = doc.y + 16
        doc.roundedRect(48, boxY, 499, boxHeight, 6).fill('#fff4f6')
        doc.fillColor('#6f5862').fontSize(11).text(supplement.note, 68, boxY + 14, { width: 459, lineGap: 4, height: boxHeight - 20, ellipsis: true })
        doc.y = boxY + boxHeight
      }
    })
    this.renderImages(doc, images)
    if (images.length === 0 && event.supplements.some(item => item.imageObjectKeys.length > 0)) this.renderImagePlaceholder(doc)
  }

  private renderImages (doc: PdfDocumentInstance, images: LoadedImage[]) {
    const width = 238
    const height = 150
    for (let index = 0; index < images.length; index += 2) {
      this.ensureSpace(doc, height + 24)
      const y = doc.y + 18
      images.slice(index, index + 2).forEach((image, column) => {
        const x = 48 + column * (width + 23)
        doc.roundedRect(x, y, width, height, 5).fillAndStroke('#fff9fa', '#edced6')
        try { doc.image(image.buffer, x + 5, y + 5, { fit: [width - 10, height - 10], align: 'center', valign: 'center' }) } catch { this.drawPlaceholder(doc, x, y, width, height) }
      })
      doc.y = y + height + 6
    }
  }

  private renderImagePlaceholder (doc: PdfDocumentInstance) {
    this.ensureSpace(doc, 110)
    const y = doc.y + 18
    this.drawPlaceholder(doc, 48, y, 499, 92)
    doc.y = y + 98
  }

  private drawPlaceholder (doc: PdfDocumentInstance, x: number, y: number, width: number, height: number) {
    doc.roundedRect(x, y, width, height, 5).fillAndStroke('#fff4f6', '#edced6')
    doc.fillColor('#b99aa5').fontSize(10).text('照片暂时没有打开', x, y + height / 2 - 6, { align: 'center', width })
  }

  private ensureSpace (doc: PdfDocumentInstance, height: number) {
    if (doc.y + height <= PAGE_BOTTOM) return
    doc.addPage({ size: 'A4', margin: 48 })
    doc.rect(0, 0, doc.page.width, doc.page.height).fill('#fffdfb')
    doc.font('journal')
  }

  private renderPageNumbers (doc: PdfDocumentInstance) {
    const range = doc.bufferedPageRange()
    for (let index = range.start; index < range.start + range.count; index++) {
      doc.switchToPage(index)
      doc.fillColor('#b99aa5').fontSize(9).text(`${index + 1} / ${range.count}`, 48, 805, { align: 'center', width: 499 })
    }
  }

  private async loadImages (events: MemoryExportRenderEvent[]) {
    const references = events.flatMap(event => event.supplements.flatMap(item => item.imageObjectKeys.map((objectKey, index) => ({ eventId: event.id, objectKey, index })))).slice(0, MAX_IMAGES)
    const warnings: string[] = []
    const images: LoadedImage[] = []
    let totalBytes = 0
    for (let offset = 0; offset < references.length; offset += 3) {
      const batch = references.slice(offset, offset + 3)
      const results = await Promise.all(batch.map(async reference => {
        try {
          const object = await this.withTimeout(this.uploads.getPublicObject(reference.objectKey), IMAGE_TIMEOUT_MS)
          if (!object.contentType.startsWith('image/') || object.buffer.length > MAX_IMAGE_BYTES || totalBytes + object.buffer.length > MAX_TOTAL_IMAGE_BYTES) throw new Error('image_limit')
          totalBytes += object.buffer.length
          return { eventId: reference.eventId, index: reference.index, buffer: object.buffer }
        } catch {
          warnings.push(`image_unavailable:${reference.eventId}:${reference.index}`)
          return null
        }
      }))
      images.push(...results.filter((value): value is LoadedImage => value !== null))
    }
    if (references.length < events.flatMap(event => event.supplements.flatMap(item => item.imageObjectKeys)).length) warnings.push('image_count_limit')
    return { images, warnings }
  }

  private withTimeout<T> (promise: Promise<T>, timeoutMs: number) {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('image_timeout')), timeoutMs)
      timer.unref()
      promise.then(value => { clearTimeout(timer); resolve(value) }, error => { clearTimeout(timer); reject(error) })
    })
  }

  private resolveFontPath () {
    const configured = process.env.PDF_FONT_PATH
    const value = [configured, ...FONT_CANDIDATES].find(path => Boolean(path && existsSync(path!)))
    if (!value) throw new Error('pdf_font_unavailable')
    return value
  }

  private formatDate (value: Date) { return value.toISOString().slice(0, 10) }
  private formatInclusiveEnd (value: Date) { const date = new Date(value); date.setUTCDate(date.getUTCDate() - 1); return this.formatDate(date) }
}
