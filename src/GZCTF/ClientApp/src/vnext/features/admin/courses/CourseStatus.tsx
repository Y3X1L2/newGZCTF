import { TrainingCourseStatus, type TrainingCourseModel } from '@Api'
import { StatusBadge } from '../../../shared'

export const courseStates = [
  { value: TrainingCourseStatus.Published, label: '已发布' },
  { value: TrainingCourseStatus.Draft, label: '草稿' },
  { value: TrainingCourseStatus.Archived, label: '已归档' },
]

export function CourseStatus({ status }: { status: TrainingCourseModel['status'] }) {
  return (
    <StatusBadge tone={status === TrainingCourseStatus.Published ? 'success' : 'neutral'}>
      {courseStates.find((s) => s.value === status)?.label ?? '未知'}
    </StatusBadge>
  )
}
