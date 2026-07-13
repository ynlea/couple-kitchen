import assert from 'node:assert/strict'
import test from 'node:test'

Object.assign(globalThis, {
  __ASSET_BASE_URL__: 'https://cdn.example.com/assets',
  __API_BASE_URL__: 'https://api.example.com/api/v1'
})

const {
  getDisplayImageUrl,
  getImageVariantUrl
} = await import('../src/utils/image-url.ts')

test('keeps the configured asset origin and encodes object keys', () => {
  const url = getDisplayImageUrl('https://api.example.com/api/v1/uploads/public/households/a%20b/photo.png', 'dish-1')
  assert.equal(url, 'https://cdn.example.com/assets/households/a%20b/photo.png?v=dish-1')
})

test('derives deterministic variant object keys', () => {
  const url = getImageVariantUrl('households/h1/dish-images/photo.png', 'thumbnail', 'dish-1')
  assert.equal(url, 'https://cdn.example.com/assets/households/h1/dish-images/photo.png.thumbnail.webp?v=dish-1')
})

test('keeps local temporary files and external URLs untouched', () => {
  assert.equal(getImageVariantUrl('wxfile://tmp/photo.png', 'thumbnail'), 'wxfile://tmp/photo.png')
  assert.equal(getImageVariantUrl('https://images.example.com/photo.png', 'thumbnail'), 'https://images.example.com/photo.png')
})

test('falls back to the API public route when no asset origin is configured', () => {
  Object.assign(globalThis, { __ASSET_BASE_URL__: '' })
  assert.equal(
    getDisplayImageUrl('households/h1/avatar.png'),
    'https://api.example.com/api/v1/uploads/public/households/h1/avatar.png?v=households%2Fh1%2Favatar.png'
  )
  Object.assign(globalThis, { __ASSET_BASE_URL__: 'https://cdn.example.com/assets' })
})

test('does not throw when a runtime caller passes a non-string image value', () => {
  const invalidImage = { imageUrl: 'https://example.com/photo.png' } as unknown as string

  assert.equal(getDisplayImageUrl(invalidImage), '')
  assert.equal(getImageVariantUrl(invalidImage, 'thumbnail'), '')
})
