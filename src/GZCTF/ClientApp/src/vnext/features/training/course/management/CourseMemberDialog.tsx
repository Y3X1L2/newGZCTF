import { MemberPickerDialog } from '../../../admin/shared/MemberPickerDialog'
import { trainingAdminApi } from '../../api/trainingAdminApi'

export function CourseMemberDialog({
  courseId,
  teacher = false,
  onClose,
  onAdded,
}: {
  courseId: number
  teacher?: boolean
  onClose: () => void
  onAdded: () => Promise<void>
}) {
  return (
    <MemberPickerDialog
      title={teacher ? '添加共同教师' : '添加学员'}
      name={teacher ? '教师' : '学员'}
      description={teacher ? '仅教师及以上角色会出现在搜索结果中。' : '可按用户名、姓名、学号或邮箱搜索。'}
      find={async (query) =>
        teacher
          ? (await trainingAdminApi.findTeacherCandidates(courseId, query || null)).filter((c) => !c.alreadyTeacher)
          : (await trainingAdminApi.findStudentCandidates(courseId, query || null)).filter((c) => !c.alreadyEnrolled)
      }
      onAdd={async (id) => {
        if (teacher) await trainingAdminApi.addTeacher(courseId, id)
        else await trainingAdminApi.addEnrollment(courseId, id)
        await onAdded()
      }}
      onClose={onClose}
    />
  )
}
