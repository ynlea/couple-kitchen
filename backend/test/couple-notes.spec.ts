import { CoupleNoteVisibility } from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { CoupleNotesService } from '../src/couple-notes/couple-notes.service'
import { PrismaService } from '../src/prisma/prisma.service'

describe('CoupleNotesService visibility', () => {
  it('combines household scope with shared or current-author visibility in list and search', async () => {
    const findMany = jest.fn().mockResolvedValue([])
    const service = createService({ coupleNote: { findMany } })

    await service.list('user-1', { search: 'coffee' })

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        householdId: 'household-1',
        deletedAt: null,
        AND: expect.arrayContaining([
          {
            OR: [
              { visibility: CoupleNoteVisibility.shared },
              { visibility: CoupleNoteVisibility.private, authorUserId: 'user-1' }
            ]
          }
        ])
      })
    }))
  })

  it('does not query a detail by bare ID', async () => {
    const findFirst = jest.fn().mockResolvedValue(null)
    const service = createService({ coupleNote: { findFirst } })

    await expect(service.get('user-1', 'private-note')).rejects.toThrow('Couple note not found.')
    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: 'private-note',
        householdId: 'household-1',
        AND: expect.any(Array)
      })
    }))
  })

  it('limits update to the current author and household', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 })
    const service = createService({ coupleNote: { updateMany } })

    await expect(service.update('user-1', 'note-2', { title: 'changed' })).rejects.toThrow('Couple note not found.')
    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: 'note-2',
        householdId: 'household-1',
        authorUserId: 'user-1',
        deletedAt: null
      }
    }))
  })
})

function createService (prisma: object) {
  return new CoupleNotesService(
    prisma as PrismaService,
    {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue({ householdId: 'household-1' })
    } as unknown as CurrentSessionService
  )
}
