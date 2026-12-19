import { Check, Eye, UserPlus, X } from 'lucide-react'
import { type ReactNode, useMemo, useRef, useState } from 'react'
import { TrainingCourseEnrollmentStatus, TrainingCourseStudentLearningDetailModel } from '@Api'
import { PaginationBar } from '../../../../shared/CatalogPagination'
import { DataTable } from '../../../../shared/DataView'
import { ActionButton, InlineFeedback, DetailDrawer } from '../../../../shared/Interaction'
import { DataState, StatusPill } from '../../../../shared/Primitives'
import { IconButton, ToolbarGroup } from '../../../../shared/Toolbar'
import { errorMessage } from '../../../../shared/errors'
import { AdminPageHeader } from '../../../admin/shared/AdminWorkbench'
import { TableIdentity } from '../../../admin/shared/TableIdentity'
import { useAdminLocalPage, useAdminQueryState } from '../../../admin/shared/useAdminQueryState'
import {
  trainingAdminApi,
  useTrainingAdminEnrollments,
  useTrainingAdminLearningSummaries,
} from '../../api/trainingAdminApi'
import { formatTrainingDate } from '../../training'
import type { ManagedCourse } from '../courseRoutes'
import styles from './CourseManagement.module.css'
import { CourseMemberDialog } from './CourseMemberDialog'
import { StudentLearningDetail } from './StudentLearningDetail'

const pageSize = 8

function enrollmentLabel(status?: TrainingCourseEnrollmentStatus) {
  if (status === TrainingCourseEnrollmentStatus.Approved) return '已通过'
  if (status === TrainingCourseEnrollmentStatus.Rejected) return '已拒绝'
  if (status === TrainingCourseEnrollmentStatus.Cancelled) return '已撤回'
  return '待审核'
}

function enrollmentTone(status?: TrainingCourseEnrollmentStatus): 'success' | 'warning' | 'neutral' {
  if (status === TrainingCourseEnrollmentStatus.Approved) return 'success'
  if (status === TrainingCourseEnrollmentStatus.Pending) return 'warning'
  return 'neutral'
}

export function CourseStudentsPanel({
  course,
  switcher,
  pending,
}: {
  course: ManagedCourse
  switcher: ReactNode
  pending: boolean
}) {
  const courseId = course.id
  const enrollmentsRequest = useTrainingAdminEnrollments(courseId, Boolean(course.canManageEnrollments && courseId))
  const summariesRequest = useTrainingAdminLearningSummaries(courseId, Boolean(course.canManageEnrollments && courseId))
  const query = useAdminQueryState()
  const [addOpen, setAddOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [detail, setDetail] = useState<TrainingCourseStudentLearningDetailModel | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  const detailCacheRef = useRef(new Map<string, TrainingCourseStudentLearningDetailModel>())
  const detailRequestIdRef = useRef(0)

  const enrollments = enrollmentsRequest.data ?? []
  const summaries = summariesRequest.data ?? []
  const summaryMap = useMemo(() => new Map(summaries.map((item) => [item.userId, item])), [summaries])
  const rows = useMemo(
    () =>
      enrollments
        .filter((e) => !pending || e.status === TrainingCourseEnrollmentStatus.Pending)
        .map((enrollment) => ({
          enrollment,
          learning: summaryMap.get(enrollment.userId),
        })),
    [enrollments, pending, summaryMap]
  )
  const { page, pageCount, rows: visibleRows } = useAdminLocalPage(enrollmentsRequest.data && rows, query, pageSize)
  const { setPage } = query
  const refresh = async () => {
    await Promise.all([enrollmentsRequest.mutate(), summariesRequest.mutate()])
  }

  const review = async (userId: string | undefined, status: TrainingCourseEnrollmentStatus) => {
    if (!userId || saving) return
    setSaving(true)
    setFeedback(null)
    try {
      await trainingAdminApi.reviewEnrollment(courseId, userId, status)
      await refresh()
      setFeedback({
        tone: 'success',
        message: status === TrainingCourseEnrollmentStatus.Approved ? '报名已通过。' : '报名已拒绝。',
      })
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '报名状态更新失败。') })
    } finally {
      setSaving(false)
    }
  }

  const openDetail = async (userId?: string) => {
    if (!userId) return
    const requestId = detailRequestIdRef.current + 1
    detailRequestIdRef.current = requestId
    const cachedDetail = detailCacheRef.current.get(userId) ?? null
    setDetailOpen(true)
    setDetail(cachedDetail)
    setDetailLoading(!cachedDetail)
    try {
      const response = await trainingAdminApi.studentLearningDetail(courseId, userId)
      if (detailRequestIdRef.current !== requestId) return
      const nextDetail = response ?? null
      if (nextDetail) detailCacheRef.current.set(userId, nextDetail)
      setDetail(nextDetail)
    } catch (requestError) {
      if (detailRequestIdRef.current !== requestId) return
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '学员学习详情加载失败。') })
      if (!cachedDetail) setDetailOpen(false)
    } finally {
      if (detailRequestIdRef.current === requestId) setDetailLoading(false)
    }
  }

  if (!course.canManageEnrollments) {
    return <DataState description="当前账户没有查看课程学员信息的权限。" title="无法管理学员" />
  }

  return (
    <section className={styles.panel}>
      <AdminPageHeader
        actions={
          <>
            {switcher}
            <ActionButton icon={<UserPlus size={17} />} onClick={() => setAddOpen(true)} type="button">
              添加学员
            </ActionButton>
          </>
        }
        title="学员管理"
      />
      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      {!enrollmentsRequest.data && !enrollmentsRequest.error ? (
        <DataState loading title="学员数据加载中" />
      ) : enrollmentsRequest.error ? (
        <DataState description="请稍后刷新重试。" title="学员数据加载失败" />
      ) : rows.length ? (
        <>
          <DataTable
            caption="课程学员与学习状态"
            rows={visibleRows}
            rowKey={({ enrollment }) => enrollment.userId ?? enrollment.userName ?? ''}
            columns={[
              {
                id: 'student',
                header: '学员',
                render: ({ enrollment }) => (
                  <TableIdentity
                    title={enrollment.realName || enrollment.userName || '未命名学员'}
                    detail={enrollment.stdNumber || (enrollment.realName && enrollment.userName)}
                  />
                ),
              },
              {
                id: 'status',
                header: '报名',
                render: ({ enrollment }) => (
                  <StatusPill tone={enrollmentTone(enrollment.status)}>{enrollmentLabel(enrollment.status)}</StatusPill>
                ),
              },
              {
                id: 'chapters',
                header: '章节',
                visibility: 'tablet',
                render: ({ enrollment, learning }) =>
                  `${learning?.completedChapterCount ?? enrollment.completedChapterCount ?? 0} / ${learning?.totalChapterCount ?? enrollment.totalChapterCount ?? 0}`,
              },
              {
                id: 'labs',
                header: '实验',
                visibility: 'desktop',
                render: ({ learning }) =>
                  learning?.challengeTotalCount
                    ? (learning.challengeSolvedCount ?? 0) + ' / ' + learning.challengeTotalCount
                    : '—',
              },
              {
                id: 'theory',
                header: '理论',
                visibility: 'desktop',
                render: ({ learning }) =>
                  learning?.theoryTotalCount
                    ? (learning.theoryPassedCount ?? 0) + ' / ' + learning.theoryTotalCount
                    : '—',
              },
              {
                id: 'activity',
                header: '最近活动',
                visibility: 'wide',
                render: ({ enrollment, learning }) =>
                  formatTrainingDate(learning?.lastActivityAt ?? enrollment.progressUpdatedAt),
              },
              {
                id: 'actions',
                width: 'compact',
                header: '操作',
                align: 'right',
                render: ({ enrollment }) => (
                  <ToolbarGroup inline>
                    <IconButton
                      label="查看学习详情"
                      size="sm"
                      shape="rounded"
                      tone="ghost"
                      onClick={() => void openDetail(enrollment.userId)}
                    >
                      <Eye size={16} />
                    </IconButton>
                    {enrollment.status === TrainingCourseEnrollmentStatus.Pending && (
                      <>
                        <IconButton
                          label="通过报名"
                          size="sm"
                          shape="rounded"
                          tone="ghost"
                          disabled={saving}
                          onClick={() => void review(enrollment.userId, TrainingCourseEnrollmentStatus.Approved)}
                        >
                          <Check size={16} />
                        </IconButton>
                        <IconButton
                          label="拒绝报名"
                          size="sm"
                          shape="rounded"
                          tone="ghost"
                          disabled={saving}
                          onClick={() => void review(enrollment.userId, TrainingCourseEnrollmentStatus.Rejected)}
                        >
                          <X size={16} />
                        </IconButton>
                      </>
                    )}
                  </ToolbarGroup>
                ),
              },
            ]}
          />
          <PaginationBar label="学员分页" quiet page={page} pageCount={pageCount} onPageChange={setPage} />
        </>
      ) : (
        <DataState title={pending ? '暂无待审核学员' : '暂无课程学员'} />
      )}

      {addOpen && (
        <CourseMemberDialog
          courseId={courseId}
          onClose={() => setAddOpen(false)}
          onAdded={async () => {
            await refresh()
            setFeedback({ tone: 'success', message: '学员已加入课程。' })
          }}
        />
      )}

      <DetailDrawer
        description={
          detail
            ? `${detail.stdNumber || detail.userName || ''} · 最近活动 ${formatTrainingDate(detail.lastActivityAt)}`
            : undefined
        }
        onClose={() => setDetailOpen(false)}
        open={detailOpen}
        title={detail?.realName || detail?.userName || '学员学习详情'}
      >
        {detailLoading ? (
          <DataState loading title="详情加载中" />
        ) : detail ? (
          <StudentLearningDetail detail={detail} />
        ) : null}
      </DetailDrawer>
    </section>
  )
}
