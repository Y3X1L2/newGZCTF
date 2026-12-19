import { describe, expect, it } from 'vitest'
import { chapterOutline, courseLabs } from '../training'
import { courseDestination, courseSections } from './courseRoutes'

describe('课程工作台', () => {
  it('默认进入有权限的分区，旧页签仅能跳转到已授权的课程内容', () => {
    const content = { id: 8, canEdit: true }
    const roster = { id: 8, canManageEnrollments: true }
    expect(courseDestination(content, null)).toBe('/admin/courses/8/chapters')
    expect(courseDestination(content, 'homework')).toBe('/admin/courses/8/chapters?tab=quizzes')
    expect(courseDestination(content, 'theoryBank')).toBe('/admin/courses/8/bank?tab=theory')
    expect(courseDestination(roster, null)).toBe('/admin/courses/8/students')
    expect(courseDestination(roster, 'challenges')).toBeUndefined()
    expect(courseDestination({ canEdit: true }, null)).toBeUndefined()
    expect(courseDestination({ id: -1, canEdit: true }, null)).toBeUndefined()
    expect(courseSections({})).toEqual([])
  })

  it('同级按顺序编号，草稿、失去父节点和循环引用的章节仍能找到', () => {
    const rows = chapterOutline({
      canEdit: true,
      chapters: [
        { id: 3, order: 4, parentId: 1 },
        { id: 1, order: 1 },
        { id: 2, parentId: 1, order: 2 },
        { id: 4, order: 3, parentId: 8 },
        { id: 5, order: 5, parentId: 6 },
        { id: 6, order: 6, parentId: 5 },
      ],
    })
    expect(rows.map((ch) => [ch.id, ch.number])).toEqual([
      [1, '1'],
      [2, '1.1'],
      [3, '1.2'],
      [4, '2'],
      [5, '3'],
      [6, '3.1'],
    ])
  })

  it('实验清单优先使用课程题库，避免重复统计，同时兼容只含章节实验的响应', () => {
    const lab = { exerciseChallengeId: 4, chapterId: 1 }
    const chapters = [{ id: 1, challenges: [lab] }]
    expect(courseLabs({ chapters })).toEqual([lab])
    expect(courseLabs({ chapters, challenges: [lab, { exerciseChallengeId: 6 }] })).toHaveLength(2)
  })
})
