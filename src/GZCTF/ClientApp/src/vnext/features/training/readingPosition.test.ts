import { afterEach, expect, it, vi } from 'vitest'
import { readPosition, rememberPosition } from './readingPosition'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

it('损坏或不完整的设备记录按无记录处理', () => {
  rememberPosition('a', 1, 3)
  const key = localStorage.key(0)!
  for (const raw of ['{', 'null', '{"chapterId":3}', '{"chapterId":0,"visitedAt":123}']) {
    localStorage.setItem(key, raw)
    expect(readPosition('a', 1)).toBeNull()
  }
})

it('浏览器拒绝读写时仍可使用服务器的学习入口', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('storage unavailable')
  })
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('storage unavailable')
  })
  expect(() => rememberPosition('a', 1, 2)).not.toThrow()
  expect(readPosition('a', 1)).toBeNull()
})
