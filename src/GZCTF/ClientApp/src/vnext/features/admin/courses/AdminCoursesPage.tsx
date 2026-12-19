import { ChevronRight, Plus } from 'lucide-react'
import {
  ActionButton,
  ActionLink,
  DataState,
  DataTable,
  FilterBar,
  PageShell,
  PaginationBar,
  PopoverSelect,
  SearchInput,
} from '../../../shared'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { useTrainingAdminCourses } from '../../training/api/trainingAdminApi'
import { courseDestination } from '../../training/course/courseRoutes'
import { courseTeacherNames } from '../../training/training'
import { AdminPageHeader } from '../shared/AdminWorkbench'
import styles from '../shared/AdminWorkbench.module.css'
import { TableIdentity } from '../shared/TableIdentity'
import { useAdminListNavigation } from '../shared/useAdminListNavigation'
import { useAdminLocalPage, useAdminQueryState } from '../shared/useAdminQueryState'
import { CourseStatus, courseStates } from './CourseStatus'

export default function AdminCoursesPage() {
  useVNextPageTitle('课程管理')
  const request = useTrainingAdminCourses()
  const query = useAdminQueryState()
  const list = useAdminListNavigation('courses', query.getSearch)
  const { params, update } = query
  const search = params.get('q') ?? ''
  const status = courseStates.find((s) => s.value === params.get('status'))?.value
  const keyword = search.trim().toLowerCase()
  const filtered = request.data?.flatMap((course) => {
    if (status && status !== course.status) return []
    const destination = courseDestination(course, null)
    if (!destination) return []
    const keywords = [course.title, courseTeacherNames(course), ...(course.tags ?? [])]
    if (keyword && !keywords.join(' ').toLowerCase().includes(keyword)) return []
    return [{ ...course, destination }]
  })
  const page = useAdminLocalPage(filtered, query, 20)
  return (
    <PageShell>
      <AdminPageHeader
        title="课程管理"
        actions={
          <ActionLink icon={<Plus size={16} />} tone="primary" to="new" state={list.origin}>
            新建课程
          </ActionLink>
        }
      />
      <FilterBar layout="search">
        <SearchInput
          shape="rounded"
          label="搜索课程"
          placeholder="搜索课程、教师或标签"
          value={search}
          onValueChange={(q) => update({ q }, { replace: true })}
        />
        <PopoverSelect
          label="课程状态"
          shape="rounded"
          value={status ?? ''}
          options={[{ value: '', label: '全部状态' }, ...courseStates]}
          onChange={(value) => update({ status: value })}
        />
      </FilterBar>
      {request.error ? (
        <DataState
          title="课程列表读取失败"
          error={request.error}
          action={<ActionButton onClick={() => void request.mutate()}>重试</ActionButton>}
        />
      ) : !filtered ? (
        <DataState loading title="正在读取课程" />
      ) : (
        <>
          <DataTable
            caption="课程管理列表"
            rows={page.rows}
            rowKey={(c) => c.destination}
            emptyTitle="没有符合条件的课程"
            emptyDescription="可调整筛选条件或新建课程。"
            rowRef={course => list.rowRef(course.id)}
            onRowClick={course => list.open(course.destination, course.id)}
            columns={[
              {
                id: 'course',
                header: '课程',
                cellClassName: styles.primaryColumn,
                render: (c) => <TableIdentity title={c.title || '未命名课程'} detail={c.tags?.join(' · ')} />,
              },
              { id: 'teacher', header: '授课教师', visibility: 'tablet', render: (c) => courseTeacherNames(c) || '—' },
              {
                id: 'chapters',
                header: '章节',
                width: 'medium',
                visibility: 'tablet',
                render: (c) => c.chapterCount ?? c.chapters?.length ?? '—',
              },
              { id: 'status', header: '状态', width: 'medium', render: (c) => <CourseStatus status={c.status} /> },
              { id: 'open', header: '', width: 'compact', render: () => <ChevronRight aria-hidden size={16} /> },
            ]}
          />
          <PaginationBar page={page.page} pageCount={page.pageCount} onPageChange={query.setPage} />
        </>
      )}
    </PageShell>
  )
}
