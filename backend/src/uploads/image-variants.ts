import sharp from 'sharp'
import { Buffer } from 'node:buffer'

export type ImageVariant = 'thumbnail' | 'display'

export interface GeneratedImageVariant {
  variant: ImageVariant
  buffer: Buffer
  contentType: 'image/webp'
}

const VARIANT_OPTIONS: Record<ImageVariant, { width: number; height: number; quality: number }> = {
  thumbnail: { width: 512, height: 512, quality: 85 },
  display: { width: 1280, height: 1280, quality: 84 }
}

export function getVariantObjectKey (objectKey: string, variant: ImageVariant) {
  return `${objectKey}.${variant}.webp`
}

export async function generateImageVariants (input: Buffer): Promise<GeneratedImageVariant[]> {
  const results: GeneratedImageVariant[] = []

  for (const variant of ['thumbnail', 'display'] as const) {
    const options = VARIANT_OPTIONS[variant]
    const buffer = await sharp(input, { failOn: 'error' })
      .rotate()
      .resize({
        width: options.width,
        height: options.height,
        fit: variant === 'thumbnail' ? 'cover' : 'inside',
        withoutEnlargement: true
      })
      .webp({ quality: options.quality })
      .toBuffer()

    results.push({
      variant,
      buffer,
      contentType: 'image/webp'
    })
  }

  return results
}
