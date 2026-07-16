import { createHash } from 'node:crypto'
import { Buffer } from 'node:buffer'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createThemePackManifest } from '../scripts/publish-theme-pack'

describe('publish theme pack manifest', () => {
  it('sorts PNG files and records deterministic size and SHA-1 metadata', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'theme-pack-'))
    try {
      await writeFile(join(directory, 'z.png'), Buffer.from('z-icon'))
      await writeFile(join(directory, 'a.png'), Buffer.from('a-icon'))
      await writeFile(join(directory, 'ignored.txt'), 'ignored')

      const manifest = await createThemePackManifest('warm-cream', 'v1', directory)
      expect(manifest.files.map(file => file.path)).toEqual(['icons/a.png', 'icons/z.png'])
      expect(manifest.files[0]).toEqual({
        path: 'icons/a.png',
        size: 6,
        sha1: createHash('sha1').update('a-icon').digest('hex')
      })
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('rejects unsafe identifiers and empty directories', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'theme-pack-empty-'))
    try {
      await expect(createThemePackManifest('../warm', 'v1', directory)).rejects.toThrow('Unsafe theme')
      await expect(createThemePackManifest('warm-cream', 'v1', directory)).rejects.toThrow('is empty')
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
