import assert from 'node:assert/strict'
import test from 'node:test'
import { extractChosenAvatarPath } from '../src/utils/avatar-picker.ts'

test('extracts standard detail.avatarUrl from chooseAvatar event', () => {
  assert.equal(
    extractChosenAvatarPath({ detail: { avatarUrl: '  wxfile://tmp_avatar.jpg  ' } }),
    'wxfile://tmp_avatar.jpg'
  )
})

test('falls back to snake_case and mpEvent.detail fields', () => {
  assert.equal(
    extractChosenAvatarPath({ detail: { avatar_url: 'http://tmp/a.jpeg' } }),
    'http://tmp/a.jpeg'
  )
  assert.equal(
    extractChosenAvatarPath({ mpEvent: { detail: { avatarUrl: 'wxfile://mp.jpg' } } }),
    'wxfile://mp.jpg'
  )
  assert.equal(
    extractChosenAvatarPath({ mpEvent: { detail: { avatar_url: 'wxfile://mp_snake.jpg' } } }),
    'wxfile://mp_snake.jpg'
  )
})

test('returns empty string for empty or invalid event payloads', () => {
  assert.equal(extractChosenAvatarPath(null), '')
  assert.equal(extractChosenAvatarPath(undefined), '')
  assert.equal(extractChosenAvatarPath({ detail: { avatarUrl: '   ' } }), '')
  assert.equal(extractChosenAvatarPath({ detail: { avatarUrl: 123 } }), '')
})
