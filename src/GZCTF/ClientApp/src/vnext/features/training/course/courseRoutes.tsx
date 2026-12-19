import { Navigate, useParams } from 'react-router'
import type { TrainingCourseModel } from '@Api'

export type ManagedCourse = TrainingCourseModel & { id: number }

export interface CourseContext {
  course: ManagedCourse
  refresh: () => Promise<unknown>
  returnToList: () => void
}

export const courseRoot = (id: number) => '/admin/courses/' + id

export function courseSections(course: TrainingCourseModel) {
  return [
    ...(course.canEdit ? ['chapters', 'bank', 'resources'] : []),
    ...(course.canManageEnrollments ? ['students'] : []),
    ...(course.canEdit || course.canManageTeachers ? ['teachers'] : []),
    ...(course.canEdit ? ['settings'] : []),
  ]
}

const legacyTabs = new Map([
  ['materials', 'chapters'],
  ['students', 'students'],
  ['teachers', 'teachers'],
  ['challenges', 'bank'],
  ['theoryBank', 'bank?tab=theory'],
  ['homework', 'chapters?tab=quizzes'],
  ['environments', 'resources?tab=templates'],
])

export function courseDestination(course: TrainingCourseModel, tab: string | null) {
  if (!course.id || !Number.isSafeInteger(course.id) || course.id < 1) return
  const available = courseSections(course)
  const target = tab ? legacyTabs.get(tab) : available[0]
  if (target && available.includes(target.split('?')[0])) return courseRoot(course.id) + '/' + target
}

export function LegacyCourseEditor({ create, quiz }: { create?: 'chapters' | 'bank'; quiz?: boolean }) {
  const { courseId, chapterId, challengeId } = useParams()
  const target = create
    ? create + '/new'
    : chapterId
      ? 'chapters/' + chapterId + (quiz ? '?section=quiz' : '')
      : challengeId
        ? 'bank/' + challengeId
        : 'settings'
  return <Navigate replace to={courseRoot(Number(courseId)) + '/' + target} />
}
