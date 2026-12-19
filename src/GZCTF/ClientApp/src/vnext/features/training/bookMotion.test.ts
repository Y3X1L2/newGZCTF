import { describe, expect, it } from 'vitest'
import { bookMotion } from './bookMotion'

const catalog = '/training'
const course = '/training/courses/7'
const chapter = course + '/chapters/25'

describe('培训阅读动效', () => {
  it('打开和返回定位到同一张封面', () => {
    const open = bookMotion(catalog, course)
    expect(open).toEqual({ direction: 'cover', returning: false, target: '[data-course-cover="7"]' })
    expect(bookMotion(course, catalog)).toEqual({ direction: 'cover', returning: true, target: open?.target })
  })

  it('进出讲义始终使用本章的书签', () => {
    const read = bookMotion(course, chapter)
    expect(read).toEqual({ direction: 'reading', returning: false, target: '[data-chapter-mark="25"]' })
    expect(bookMotion(chapter, course)).toEqual({ direction: 'reading', returning: true, target: read?.target })
  })

  it('换章时只等待目标章，不按章节编号猜方向', () => {
    expect(bookMotion(chapter, course + '/chapters/3')).toEqual({
      direction: 'turn', target: '[data-sheet="3"]',
    })
  })

  it.each([
    [catalog, chapter], [course, course], [chapter, chapter], [chapter, '/training/courses/8/chapters/3'],
    [course, chapter + '/theory'], [course, course + '/edit'], [chapter, '/training/courses/8'],
    [course, '/games'], [catalog, '/training/courses/new'],
  ])('不拦截 %s → %s', (from, to) => {
    expect(bookMotion(from, to)).toBeUndefined()
  })
})
