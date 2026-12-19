import { CalendarCheck, Plus } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigationType, useSearchParams } from 'react-router'
import { TrainingCourseProgressStatus, type TrainingCourseModel } from '@Api'
import { responseStatus } from '../../../../api-client/swr'
import {
  ActionButton,
  ActionLink,
  DataState,
  InlineFeedback,
  PageShell,
} from '../../../shared'
import { useBookPageReady } from '../useBookPageReady'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { useCurrentAccount } from '../../account/useCurrentAccount'
import { trainingLearnerApi, useTrainingCourses, useTrainingOverview } from '../api/trainingLearnerApi'
import { readPosition } from '../readingPosition'
import { courseProgress, matchesScope, trainingScopes } from '../training'
import { TrainingCatalogFilters } from './TrainingCatalogFilters'
import { TrainingCourseCard } from './TrainingCourseCard'
import accessibility from '../../../shared/Accessibility.module.css'
import styles from './TrainingPage.module.css'
import { TrainingResumeBanner } from './TrainingResumeBanner'

const emptyCourses: TrainingCourseModel[] = []

export function TrainingPage() {
  useVNextPageTitle('培训')
  const { user, isTeacher, isAuthenticated } = useCurrentAccount()
  const { data, error, mutate } = useTrainingCourses()
  useBookPageReady(Boolean(data || error))
  const status = responseStatus(error)
  const overview = useTrainingOverview(isAuthenticated && status !== 401 && status !== 403)
  const [checkInFailed, setCheckInFailed] = useState(false)
  const [params, setParams] = useSearchParams()
  const { key: locationKey, pathname, search, hash } = useLocation()
  const navigationType = useNavigationType()
  const pendingSearches = useRef<string[]>([])
  useLayoutEffect(() => {
    // Keep consecutive edits together until the router commits their URL.
    const pending = pendingSearches.current
    const committed = pending.lastIndexOf(params.toString())
    if (navigationType === 'POP' || committed < 0) pending.length = 0
    else pending.splice(0, committed + 1)
  }, [locationKey, navigationType, params])

  const courses = error ? emptyCourses : data ?? emptyCourses
  const query = params.get('q') ?? ''
  const tag = params.get('tag') ?? ''
  const canTeach = isTeacher || courses.some((course) => course.canEdit)
  const scopes = trainingScopes.filter(
    (item) => (item.id !== 'teaching' || canTeach) && (item.id !== 'learning' || isAuthenticated)
  )
  const requestedScope = params.get('scope') === 'draft' ? 'teaching' : params.get('scope')
  const scope = scopes.find((item) => item.id === requestedScope)?.id ?? 'all'
  const tags = useMemo(() => {
    const values = new Set(courses.flatMap((course) => course.tags ?? []).filter(Boolean))
    if (tag) values.add(tag)
    return [...values].sort((a, b) => a.localeCompare(b, 'zh-CN'))
  }, [courses, tag])
  const learning = useMemo(() => {
    if (!isAuthenticated) return undefined
    const candidates = courses.flatMap((course) => {
      if (!course.id || !course.canLearn || course.progressStatus === TrainingCourseProgressStatus.Completed) return []
      const position = readPosition(user?.userId, course.id)
      const progress = courseProgress(course)
      if (progress.total > 0 && progress.completed >= progress.total) return []
      if (!matchesScope(course, 'learning') && !(position && course.progressStatus == null)) return []
      return [
        {
          course: { ...course, id: course.id },
          position,
          studiedAt: Math.max(course.lastStudiedAt ?? 0, position?.visitedAt ?? 0),
        },
      ]
    })
    return candidates.sort((a, b) => b.studiedAt - a.studiedAt)[0]
  }, [courses, isAuthenticated, user?.userId])
  const keyword = query.trim().toLocaleLowerCase('zh-CN')
  const visible = courses.filter(
    (course) =>
      matchesScope(course, scope) &&
      (!tag || course.tags?.includes(tag)) &&
      (!keyword ||
        [course.title, course.summary, ...(course.tags ?? [])].join(' ').toLocaleLowerCase('zh-CN').includes(keyword))
  )

  function filter(key: 'q' | 'scope' | 'tag', value: string) {
    const pending = pendingSearches.current
    const current = pending.at(-1) ?? params.toString()
    const next = new URLSearchParams(current)
    if (value) next.set(key, value)
    else next.delete(key)
    const search = next.toString()
    if (search === current) return
    pending.push(search)
    setParams(next, { replace: key === 'q', preventScrollReset: true })
  }

  async function checkIn() {
    if (!overview.data || overview.data.checkedInToday) return
    setCheckInFailed(false)
    try {
      const result = await trainingLearnerApi.checkIn()
      await overview.mutate(result, { revalidate: false })
    } catch {
      setCheckInFailed(true)
    }
  }

  if (error) {
    const returnUrl = encodeURIComponent(pathname + search + hash)
    return (
      <PageShell>
        <h1 className={accessibility.srOnly}>培训</h1>
        {status === 401 ? (
          <DataState
            title="登录后查看课程"
            description="登录后可以浏览培训目录，继续上次的学习进度。"
            spot="unlock-key"
            action={<ActionLink shape="pill" tone="primary" to={`/account/login?returnUrl=${returnUrl}`}>登录</ActionLink>}
          />
        ) : status === 403 ? (
          <DataState title="没有课程访问权限" description="当前账户无法查看培训目录，请联系管理员。" />
        ) : (
          <DataState
            title="课程加载失败"
            error={error}
            action={<ActionButton onClick={async () => { await mutate() }}>重试</ActionButton>}
          />
        )}
      </PageShell>
    )
  }

  return (
    <PageShell>
      <h1 className={accessibility.srOnly}>培训</h1>
      {learning && (
        <TrainingResumeBanner
          key={learning.course.id}
          course={learning.course}
          lastChapterId={learning.position?.chapterId}
        />
      )}
      <section aria-label="课程画册">
        <TrainingCatalogFilters query={query} scope={scope} scopes={scopes} tag={tag} tags={tags} onChange={filter}>
          {data && (
            <span aria-live="polite" className={styles.count}>
              {visible.length} 门课程
            </span>
          )}
          {isAuthenticated && overview.data && (
            <ActionButton
              shape="pill"
              size="sm"
              icon={<CalendarCheck aria-hidden size={16} />}
              loadingLabel="签到中"
              disabled={overview.data.checkedInToday}
              onClick={checkIn}
            >
              {overview.data.checkedInToday
                ? `今日已签 · 连续 ${overview.data.currentCheckInStreak ?? 0} 天`
                : '今日签到'}
            </ActionButton>
          )}
          {isTeacher && (
            <ActionLink icon={<Plus aria-hidden size={16} />} shape="pill" size="sm" to="/admin/courses/new">
              新建课程
            </ActionLink>
          )}
        </TrainingCatalogFilters>
        {checkInFailed && <InlineFeedback tone="danger">签到失败，请稍后重试。</InlineFeedback>}
        {!data ? (
          <DataState loading title="课程加载中" />
        ) : visible.length ? (
          <div className={styles.grid}>
            {visible.map((course) => (
              <TrainingCourseCard course={course} key={course.id} />
            ))}
          </div>
        ) : (
          <DataState
            spot={courses.length ? 'scan-sheet' : 'node-cursor'}
            description={courses.length ? '调整搜索、范围或标签后重试。' : '课程发布后会显示在这里。'}
            title={courses.length ? '没有符合条件的课程' : '暂无课程'}
          />
        )}
      </section>
    </PageShell>
  )
}
