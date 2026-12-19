import { isAxiosError } from 'axios'
import { Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate, useParams, useSearchParams } from 'react-router'
import { TrainingCourseEnrollmentStatus } from '@Api'
import { TextAreaField } from '../../../shared/FormControls'
import { ActionButton, ActionLink, InlineFeedback, VNextDialog } from '../../../shared/Interaction'
import { PageShell, SurfaceCard } from '../../../shared/Layout'
import { DataState, PageHeader } from '../../../shared/Primitives'
import { errorMessage } from '../../../shared/errors'
import { useBookPageReady } from '../useBookPageReady'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { useCurrentAccount } from '../../account/useCurrentAccount'
import { trainingLearnerApi, useTrainingCourseDetail } from '../api/trainingLearnerApi'
import { readPosition } from '../readingPosition'
import { chapterReadingChoice } from '../training'
import { CourseFrontispiece } from './CourseFrontispiece'
import { courseDestination } from './courseRoutes'
import { CourseSyllabus } from './CourseSyllabus'

const legacySections: Record<string, string> = {
  chapters: 'course-syllabus',
  resources: 'course-resources',
  practice: 'course-syllabus',
  progress: 'course-syllabus',
}

export function TrainingCoursePage() {
  const { courseId } = useParams()
  return <CourseWorkspace key={courseId} id={Number(courseId)} />
}

function CourseWorkspace({ id }: { id: number }) {
  const valid = Number.isInteger(id) && id > 0
  const [params, setParams] = useSearchParams()
  const { user } = useCurrentAccount()
  const request = useTrainingCourseDetail(id, valid)
  const detail = request.data
  const course = detail && detail.id == null ? { ...detail, id } : detail
  useVNextPageTitle(course?.title || '课程详情')
  const [enrollOpen, setEnrollOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  const rawTab = params.get('tab')
  const management = course && courseDestination(course, null)
  const active = rawTab && course && courseDestination(course, rawTab)
  const isReady = Boolean(course)
  useBookPageReady(isReady)
  useEffect(() => {
    if (!isReady || !rawTab || active) return
    const anchor = Object.hasOwn(legacySections, rawTab) && legacySections[rawTab]
    if (anchor) document.getElementById(anchor)?.scrollIntoView?.({ block: 'start' })
    const next = new URLSearchParams(params)
    next.delete('tab')
    setParams(next, { replace: true, preventScrollReset: true })
  }, [isReady, rawTab, active, params, setParams])

  async function changeEnrollment(withdraw: boolean) {
    if (!course || submitting) return
    setSubmitting(true)
    setFeedback(null)
    try {
      if (withdraw) await trainingLearnerApi.cancelEnrollment(id)
      else await trainingLearnerApi.enroll(id, reason.trim())
      await request.mutate()
      setEnrollOpen(false)
      setReason('')
      setFeedback({ tone: 'success', message: withdraw ? '报名申请已撤回。' : '报名申请已提交，课程状态已更新。' })
    } catch (error) {
      setFeedback({
        tone: 'danger',
        message: errorMessage(error, withdraw ? '撤回报名申请失败。' : '报名申请提交失败。'),
      })
    } finally {
      setSubmitting(false)
    }
  }

  if (!valid) return <DataState description="课程编号不是有效数字。" title="课程参数错误" />
  if (!course && !request.error) return <DataState loading title="课程加载中" />
  if (!course && isAxiosError(request.error) && request.error.response?.status === 401) {
    const query = params.toString()
    const returnUrl = `/training/courses/${id}${query ? `?${query}` : ''}`
    return (
      <PageShell>
        <SurfaceCard>
          <PageHeader
            title="登录查看课程"
            description="使用平台账户登录，即可继续访问这门课程。"
            border={false}
            actions={
              <ActionLink shape="pill" to={`/account/login?returnUrl=${encodeURIComponent(returnUrl)}`}>
                登录平台
              </ActionLink>
            }
          />
        </SurfaceCard>
      </PageShell>
    )
  }
  if (!course) return <DataState description="课程不存在，或当前账户没有查看权限。" title="无法打开课程" />
  const canRead = Boolean(course.canLearn || course.canEdit)
  const preview = Boolean(management && params.get('view') === 'student')
  const syllabus = preview ? { ...course, canEdit: false } : course
  const reading = chapterReadingChoice(syllabus, readPosition(user?.userId, course.id)?.chapterId)

  if (active) return <Navigate replace to={active} />
  return (
    <PageShell>
      <CourseFrontispiece
        course={preview ? { ...syllabus, totalChapterCount: reading.chapters.length } : course}
        preview={preview}
        reading={reading}
        canRead={canRead}
        management={management}
        submitting={submitting}
        onEnroll={() => setEnrollOpen(true)}
        onCancel={() => changeEnrollment(true)}
      />
      {feedback && !enrollOpen && <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback>}
      {course.enrollmentStatus === TrainingCourseEnrollmentStatus.Rejected && (
        <InlineFeedback tone="danger">上次报名未通过，可以修改申请理由后重新提交。</InlineFeedback>
      )}
      <CourseSyllabus course={syllabus} reading={reading} canRead={canRead} />
      <VNextDialog
        open={enrollOpen}
        title="申请加入课程"
        onClose={() => {
          if (!submitting) setEnrollOpen(false)
        }}
        description="提交后可在课程页查看报名结果。"
        footer={
          <>
            <ActionButton disabled={submitting} onClick={() => setEnrollOpen(false)}>
              取消
            </ActionButton>
            <ActionButton
              disabled={submitting}
              tone="primary"
              icon={<Send size={16} />}
              onClick={() => changeEnrollment(false)}
            >
              {submitting ? '正在提交' : '提交申请'}
            </ActionButton>
          </>
        }
      >
        {feedback?.tone === 'danger' && <InlineFeedback tone="danger">{feedback.message}</InlineFeedback>}
        <TextAreaField
          label="申请理由"
          hint={`${reason.length} / 512`}
          maxLength={512}
          onValueChange={setReason}
          placeholder="说明希望学习本课程的原因，可留空。"
          rows={5}
          value={reason}
        />
      </VNextDialog>
    </PageShell>
  )
}
