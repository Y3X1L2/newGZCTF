import { useOutletContext, useParams } from 'react-router'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { AdminSections, useAdminSection } from '../../admin/shared/AdminSections'
import { AdminPageHeader } from '../../admin/shared/AdminWorkbench'
import type { CourseContext } from './courseRoutes'
import { CourseChallengesPanel } from './management/CourseChallengesPanel'
import { CourseChapters } from './management/CourseChapters'
import { CourseEnvironmentPanel } from './management/CourseEnvironmentPanel'
import { CourseStudentsPanel } from './management/CoursePeoplePanels'
import { CourseResourcesPanel } from './management/CourseResourcesPanel'
import { CourseTeachersPanel } from './management/CourseTeachersPanel'
import { CourseTheoryBankPanel } from './management/CourseTheoryBankPanel'

const sections = {
  chapters: [
    { id: 'outline', label: '章节目录' },
    { id: 'quizzes', label: '课后测验' },
  ],
  bank: [
    { id: 'labs', label: '实操题' },
    { id: 'theory', label: '理论题' },
  ],
  resources: [
    { id: 'materials', label: '配套资料' },
    { id: 'templates', label: '环境模板' },
  ],
  students: [
    { id: 'all', label: '全部学员' },
    { id: 'pending', label: '待审核' },
  ],
  teachers: [],
}

export default function CourseManagement() {
  const { course, refresh } = useOutletContext<CourseContext>()
  const { area } = useParams()
  const tabs = sections[area as keyof typeof sections] ?? []
  const { section, select } = useAdminSection(tabs, tabs[0]?.id ?? '')
  useVNextPageTitle(course.title || '课程管理')
  const switcher = tabs.length > 0 && (
    <AdminSections label="课程分区" sections={tabs} section={section} onChange={select} />
  )
  switch (area) {
    case 'chapters':
      return <CourseChapters course={course} switcher={switcher} quizzes={section === 'quizzes'} />
    case 'students':
      return <CourseStudentsPanel course={course} switcher={switcher} pending={section === 'pending'} />
    case 'teachers':
      return <CourseTeachersPanel course={course} onCourseChanged={refresh} />
    case 'bank':
      return (
        <>
          <AdminPageHeader title="课程题库" actions={switcher} />
          {section === 'theory' ? (
            <CourseTheoryBankPanel course={course} />
          ) : (
            <CourseChallengesPanel course={course} onCourseChanged={refresh} />
          )}
        </>
      )
    case 'resources':
      return (
        <>
          <AdminPageHeader title="课程资源" actions={switcher} />
          {section === 'templates' ? (
            <CourseEnvironmentPanel course={course} />
          ) : (
            <CourseResourcesPanel course={course} onCourseChanged={refresh} />
          )}
        </>
      )
  }
}
