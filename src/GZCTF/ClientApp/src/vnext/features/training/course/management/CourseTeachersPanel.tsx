import { Trash2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { TrainingCourseTeacherRole } from '@Api'
import { DataTable } from '../../../../shared/DataView'
import { ActionButton, InlineFeedback } from '../../../../shared/Interaction'
import { IconButton } from '../../../../shared/Toolbar'
import { errorMessage } from '../../../../shared/errors'
import { AdminPageHeader } from '../../../admin/shared/AdminWorkbench'
import { trainingAdminApi } from '../../api/trainingAdminApi'
import { formatTrainingDate } from '../../training'
import type { ManagedCourse } from '../courseRoutes'
import styles from './CourseManagement.module.css'
import { CourseMemberDialog } from './CourseMemberDialog'

export function CourseTeachersPanel({
  course,
  onCourseChanged,
}: {
  course: ManagedCourse
  onCourseChanged: () => Promise<unknown>
}) {
  const courseId = course.id
  const [addOpen, setAddOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)

  const removeTeacher = async (teacherId?: string) => {
    if (!teacherId || saving) return
    setSaving(true)
    try {
      await trainingAdminApi.removeTeacher(courseId, teacherId)
      await onCourseChanged()
      setFeedback({ tone: 'success', message: '共同教师已移除。' })
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '移除教师失败。') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={styles.panel}>
      <AdminPageHeader
        actions={
          course.canManageTeachers ? (
            <ActionButton icon={<UserPlus size={17} />} onClick={() => setAddOpen(true)} type="button">
              添加教师
            </ActionButton>
          ) : null
        }
        description="共同教师可以维护课程内容；只有课程创建者和管理员可以调整教师成员。"
        title="授课教师"
      />
      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      <DataTable
        caption="授课教师"
        rows={course.teachers ?? []}
        rowKey={(teacher) => teacher.teacherId ?? teacher.userName ?? ''}
        emptyTitle="暂未指定教师"
        emptyDescription="课程成员维护后将显示在这里。"
        columns={[
          {
            id: 'name',
            header: '教师',
            render: (teacher) => (
              <div className={styles.identity}>
                {teacher.teacherId ? (
                  <Link to={`/users/${teacher.teacherId}`}>{teacher.realName || teacher.userName || '未命名教师'}</Link>
                ) : (
                  <strong>{teacher.realName || teacher.userName || '未命名教师'}</strong>
                )}
                {teacher.realName && teacher.userName !== teacher.realName && <small>{teacher.userName}</small>}
              </div>
            ),
          },
          {
            id: 'role',
            header: '职责',
            render: (teacher) => (
              <span>{teacher.role === TrainingCourseTeacherRole.Owner ? '课程负责人' : '共同教师'}</span>
            ),
          },
          { id: 'time', header: '加入时间', render: (teacher) => formatTrainingDate(teacher.assignedAt) },
          ...(course.canManageTeachers
            ? [
                {
                  id: 'actions',
                  header: '操作',
                  render: (teacher: NonNullable<ManagedCourse['teachers']>[number]) =>
                    teacher.role !== TrainingCourseTeacherRole.Owner && (
                      <IconButton
                        size="sm"
                        label="移除教师"
                        disabled={saving}
                        onClick={() => void removeTeacher(teacher.teacherId)}
                      >
                        <Trash2 size={16} />
                      </IconButton>
                    ),
                },
              ]
            : []),
        ]}
      />

      {addOpen && (
        <CourseMemberDialog
          courseId={courseId}
          teacher
          onClose={() => setAddOpen(false)}
          onAdded={async () => {
            await onCourseChanged()
            setFeedback({ tone: 'success', message: '共同教师已添加。' })
          }}
        />
      )}
    </section>
  )
}
