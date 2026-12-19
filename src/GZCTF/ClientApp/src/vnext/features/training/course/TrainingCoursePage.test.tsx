import { fireEvent, render, screen, within } from '@testing-library/react'
import { Link, useLocation, MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { rememberPosition } from '../readingPosition'
import { TrainingCoursePage } from './TrainingCoursePage'

vi.mock('../../account/useCurrentAccount', () => ({ useCurrentAccount: () => ({ user: { userId: 'reader-a' } }) }))
beforeEach(() => window.localStorage.clear())
vi.mock('../../../shared/useVNextPageTitle', () => ({ useVNextPageTitle: () => undefined }))
vi.mock('../api/trainingLearnerApi', () => ({
  useTrainingCourseDetail: (id: number) => ({
    data: {
      id,
      title: `课程 ${id}`,
      summary: '信号导读',
      description: id === 5 ? '## 课堂笔记\n\n用证据核对记录。' : '信号导读',
      canLearn: id >= 3 && id !== 6,
      canEdit: id === 4,
      canManageEnrollments: id === 4 || id === 6,
      status: id === 4 ? 'Draft' : 'Published',
      resources:
        id === 5
          ? []
          : [
              { id: 1, title: '阅读材料', type: 'Link', externalUrl: 'https://example.invalid/reading' },
              { id: 2, title: '教师底稿', type: 'File', downloadUrl: '/private-guide', isVisible: false },
              { id: 3, title: '记录表', type: 'File', downloadUrl: '/api/files/sample.csv' },
              { id: 4, title: '失效地址', type: 'Link', externalUrl: 'javascript:void(0)' },
            ],
      completedChapterCount: id === 5 ? 2 : id === 8 ? 0 : 1,
      chapterCount: 2,
      chapters: [
        {
          id: 12,
          title: '观察',
          order: 2,
          summary: '记录波形',
          isPublished: true,
          progressStatus: id === 7 ? null : id === 5 ? 'Completed' : 'Learning',
          challenges: [{ id: 73 }],
          theoryPaper: { isPublished: true },
        },
        {
          id: 11,
          title: '导读',
          order: 1,
          isPublished: true,
          progressStatus: id === 7 ? null : id === 8 ? 'Learning' : 'Completed',
        },
        { id: 13, title: '备课草稿', order: 3, isPublished: false },
      ],
    },
  }),
  trainingLearnerApi: {},
}))

function Destination() {
  const { pathname, search } = useLocation()
  return <div>{pathname + search}</div>
}

function course(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Link to="/training/courses/2">另一门课程</Link>
      <Routes>
        <Route path="/admin/courses/*" element={<Destination />} />
        <Route path="/training/courses/:courseId" element={<TrainingCoursePage />} />
      </Routes>
    </MemoryRouter>
  )
}

describe('课程教材与教师工作台', () => {
  it('学员视图排除备课草稿，并保留教师返回目录的入口', () => {
    course('/training/courses/4?view=student')
    expect(screen.queryByText('备课草稿')).toBeNull()
    expect(screen.getByRole('link', { name: '返回课程管理' })).toHaveAttribute('href', '/admin/courses/4/chapters')
  })
  it('访客可看公开资源摘要，不能进入章节或访问附件地址', () => {
    course('/training/courses/1?tab=resources')
    expect(screen.getByRole('heading', { name: '章节大纲' })).toBeVisible()
    expect(screen.getByText('阅读材料')).toBeVisible()
    expect(screen.queryByRole('link', { name: /打开阅读材料|下载记录表/ })).toBeNull()
    expect(screen.queryByText('教师底稿')).toBeNull()
    expect(screen.queryByText('记录波形')).toBeNull()
    expect(screen.queryByRole('button', { name: '课程管理' })).toBeNull()
  })
  it('切换课程清理上一门课的报名草稿', () => {
    course('/training/courses/1')
    fireEvent.click(screen.getByRole('button', { name: '申请报名' }))
    fireEvent.change(screen.getByRole('textbox', { name: /申请理由/ }), { target: { value: '第一门课程的申请' } })
    fireEvent.click(screen.getByRole('button', { name: '取消' }))
    fireEvent.click(screen.getByRole('link', { name: '另一门课程' }))
    fireEvent.click(screen.getByRole('button', { name: '申请报名' }))
    expect(screen.getByRole('textbox', { name: /申请理由/ })).toHaveValue('')
  })
  it('学员从刊头直达当前章，单页大纲整行可用，权限过滤章节、资源及安全链接', () => {
    course('/training/courses/3?tab=progress')
    expect(screen.getByRole('link', { name: '继续第 2 章：观察' })).toHaveAttribute(
      'href',
      '/training/courses/3/chapters/12'
    )
    expect(screen.getByText('已完成 1 / 2 章')).toBeVisible()
    const outline = within(screen.getByRole('list', { name: '课程章节' }))
    const links = outline.getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/training/courses/3/chapters/11',
      '/training/courses/3/chapters/12',
    ])
    expect(within(links[0]).getByRole('img', { name: '已完成' })).toBeInTheDocument()
    expect(within(links[1]).getByRole('img', { name: '当前章节' })).toBeInTheDocument()
    expect(within(links[1]).getByText('记录波形 · 含 1 项实操实验 · 课后测验')).toBeInTheDocument()
    expect(screen.queryByText('备课草稿')).toBeNull()
    expect(screen.getByRole('link', { name: '下载记录表' })).toHaveAttribute('href', '/api/files/sample.csv')
    expect(screen.getByRole('link', { name: '打开阅读材料' })).toHaveAttribute(
      'href',
      'https://example.invalid/reading'
    )
    expect(screen.queryByRole('link', { name: /失效地址/ })).toBeNull()
    expect(screen.queryByRole('heading', { name: '课程导读' })).toBeNull()
    expect(screen.queryByText('已发布')).toBeNull()
    expect(screen.queryByText('课程构成')).toBeNull()
    expect(screen.queryByRole('button', { name: '课程介绍' })).toBeNull()
  })
  it('多章学习中时，书签只标记刊头续读的那一章', () => {
    rememberPosition('reader-a', 8, 12)
    course('/training/courses/8')
    const resume = screen.getByRole('link', { name: '继续第 2 章：观察' })
    const bookmark = screen.getByRole('img', { name: '当前章节' })
    expect(bookmark.closest('a')).toHaveAttribute('href', resume.getAttribute('href'))
    expect(screen.queryByRole('img', { name: '阅读位置' })).toBeNull()
  })
  it('仅有课程汇总时不推测任何章节的状态，仍可从第一章开始', () => {
    course('/training/courses/7')
    expect(screen.getByText('已完成 1 / 2 章')).toBeVisible()
    expect(screen.getByRole('link', { name: '从第 1 章读起' })).toHaveAttribute(
      'href',
      '/training/courses/7/chapters/11'
    )
    expect(screen.queryByRole('img', { name: '已完成' })).toBeNull()
    expect(screen.queryByRole('img', { name: '当前章节' })).toBeNull()
  })
  it('旧版只有课程汇总时按当前账号的实际位置续读；章节进度和对勾仍取自服务端', () => {
    rememberPosition('reader-a', 7, 12)
    rememberPosition('reader-b', 7, 11)
    course('/training/courses/7')
    expect(screen.getByRole('link', { name: '继续第 2 章：观察' })).toHaveAttribute(
      'href',
      '/training/courses/7/chapters/12'
    )
    expect(screen.getByText('已完成 1 / 2 章')).toBeVisible()
    expect(screen.queryByRole('img', { name: '当前章节' })).toBeNull()
    expect(screen.getByRole('img', { name: '阅读位置' }).closest('a')).toHaveAttribute(
      'href',
      '/training/courses/7/chapters/12'
    )
  })
  it.each([11, 13, 404])('已完成或不可见的位置 %i 遵从可读的服务端章节', (id) => {
    rememberPosition('reader-a', 3, id)
    course('/training/courses/3')
    expect(screen.getByRole('link', { name: '继续第 2 章：观察' })).toHaveAttribute(
      'href',
      '/training/courses/3/chapters/12'
    )
  })
  it('已完成课程可复习首章，与简介不同的导读保留，空资料区折叠', () => {
    course('/training/courses/5')
    expect(within(screen.getByRole('list', { name: '课程章节' })).getAllByRole('img')).toHaveLength(2)
    expect(screen.getAllByRole('img', { name: '已完成' })).toHaveLength(2)
    expect(screen.getByRole('link', { name: '从头复习' })).toHaveAttribute('href', '/training/courses/5/chapters/11')
    expect(screen.getByRole('heading', { name: '课程导读' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: '配套资料' })).toBeNull()
  })
  it('教师仍可阅读教材，管理入口打开章节编排', () => {
    course('/training/courses/4')
    expect(screen.getByText('草稿')).toBeVisible()
    expect(screen.getByRole('heading', { name: '章节大纲' })).toBeVisible()
    expect(screen.getByRole('link', { name: '课程管理' })).toHaveAttribute('href', '/admin/courses/4/chapters')
  })
  it('旧测验深链接定位到本课程的测验目录', () => {
    course('/training/courses/4?tab=homework')
    expect(screen.getByText('/admin/courses/4/chapters?tab=quizzes')).toBeVisible()
  })
  it('仅有学员审核权限时只提供学员管理入口', () => {
    course('/training/courses/6?tab=theoryBank')
    expect(screen.getByRole('link', { name: '课程管理' })).toHaveAttribute('href', '/admin/courses/6/students')
    expect(screen.queryByRole('link', { name: '编辑课程' })).toBeNull()
  })
})
