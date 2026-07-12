export type JournalEventKind = 'order_completed' | 'review_saved' | 'wish_completed' | 'anniversary'
export type MemoryExportStatus = 'queued' | 'processing' | 'succeeded' | 'failed' | 'expired'
export interface MemoryExportSelection { rangeStart: string; rangeEnd: string; kinds?: JournalEventKind[] }
export interface MemoryExportPreview { count: number; kinds: JournalEventKind[]; rangeStart: string; rangeEnd: string; coverImageUrl: string | null; sampleTitles: string[] }
export interface MemoryExport { id: string; rangeStart: string; rangeEnd: string; kinds: JournalEventKind[]; eventIdsSnapshot: string[]; status: MemoryExportStatus; fileSize: number | null; expiresAt: string | null; errorCode: string | null; warnings: string[]; createdAt: string; downloadReady: boolean }
