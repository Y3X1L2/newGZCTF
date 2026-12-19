import { BookOpen, Eye, FolderOpen, GraduationCap, Library, Settings2, Users } from 'lucide-react'
import { Suspense } from 'react'
import { Navigate, Outlet, useLocation, useMatch, useParams } from 'react-router'
import { TrainingCourseEnrollmentStatus } from '@Api'
import { ActionButton, ActionLink, DataState, PageShell, ToolbarGroup } from '../../../shared'
import { useTrainingAdminCourse, useTrainingAdminEnrollments } from '../../training/api/trainingAdminApi'
import { courseRoot, courseSections, type CourseContext } from '../../training/course/courseRoutes'
import layout from '../shared/EditorLayout.module.css'
import { useAdminListBack } from '../shared/useAdminListNavigation'
import { AdminSection } from '../shell/AdminSection'
import shell from '../shell/AdminSection.module.css'
import { CourseStatus } from './CourseStatus'

export default function CourseAdminShell() {
  const { courseId } = useParams()
  const area = useMatch('/admin/courses/:courseId/:area/*')?.params.area ?? ''
  const { pathname } = useLocation()
  const { back: link, returnToList } = useAdminListBack('/admin/courses')
  const back = { ...link, label: '返回课程列表' }
  const id = Number(courseId)
  const valid = Number.isSafeInteger(id) && id > 0 && String(id) === courseId
  const { data, error, mutate } = useTrainingAdminCourse(id, valid)
  const enrollments = useTrainingAdminEnrollments(id, Boolean(data?.canManageEnrollments))
  if (!valid || error || !data || (data.id != null && data.id !== id)) {
    return (
      <AdminSection title="课程菜单" back={back} groups={[]}>
        {!valid ? <DataState title="课程编号无效" /> : !data && !error ? (
          <DataState loading title="正在读取课程" />
        ) : (
          <DataState title="无法打开课程管理" error={error}
            action={<ActionButton onClick={() => void mutate()}>重试</ActionButton>} />
        )}
      </AdminSection>
    )
  }
  const course = { ...data, id }
  const allowed = courseSections(course)
  const base = courseRoot(id) + '/'
  if (!area && allowed.length) return <Navigate replace to={base + allowed[0]} />
  const pending = enrollments.data?.filter((row) => row.status === TrainingCourseEnrollmentStatus.Pending).length
  const groups = [
    {
      label: '教学内容',
      items: [
        { label: '章节编排', route: 'chapters', icon: BookOpen },
        { label: '课程题库', route: 'bank', icon: Library },
        { label: '课程资源', route: 'resources', icon: FolderOpen },
      ],
    },
    {
      label: '教学组织',
      items: [
        { label: '学员管理', route: 'students', icon: Users, count: pending },
        { label: '授课教师', route: 'teachers', icon: GraduationCap },
      ],
    },
    { label: '管理', items: [{ label: '课程设置', route: 'settings', icon: Settings2 }] },
  ]
    .map((group) => ({
      ...group,
      items: group.items
        .filter((item) => allowed.includes(item.route))
        .map((item) => ({ ...item, route: base + item.route })),
    }))
    .filter((group) => group.items.length)
  return (
    <AdminSection
      title="课程菜单"
      navigationLabel={course.title}
      groups={groups}
      workspaceClassName={shell.detailWorkspace}
      back={back}
    >
      <PageShell>
        <div className={layout.heading}>
          <ToolbarGroup>
            <BookOpen aria-hidden size={16} />
            {course.title}
            <CourseStatus status={course.status} />
          </ToolbarGroup>
          <ActionLink size="sm" tone="ghost" icon={<Eye size={16} />} to={'/training/courses/' + id + '?view=student'}>
            学员视图
          </ActionLink>
        </div>
        {allowed.includes(area) ? (
          <Suspense fallback={<DataState loading title="正在加载页面" />}>
            <Outlet key={pathname} context={{ course, refresh: mutate, returnToList } satisfies CourseContext} />
          </Suspense>
        ) : (
          <DataState title="当前课程分区不可用" description="请检查课程权限或从目录选择其他分区。" />
        )}
      </PageShell>
    </AdminSection>
  )
}
