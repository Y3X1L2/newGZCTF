import { TheoryBankPanel } from '../../../admin/theory/TheoryBankPanel'
import { trainingAdminApi, useCourseQuestions } from '../../api/trainingAdminApi'
import type { ManagedCourse } from '../courseRoutes'

export function CourseTheoryBankPanel({ course }: { course: ManagedCourse }) {
  const id = course.id
  const request = useCourseQuestions(id)
  return (
    <TheoryBankPanel
      embedded
      request={request}
      commands={{
        createQuestion: (draft) => trainingAdminApi.createTheoryQuestion(id, draft),
        updateQuestion: (questionId, draft) => trainingAdminApi.updateTheoryQuestion(id, questionId, draft),
        removeQuestion: (questionId) => trainingAdminApi.deleteTheoryQuestion(id, questionId),
      }}
    />
  )
}
