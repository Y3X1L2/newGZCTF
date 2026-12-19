import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TrainingCourseProgressStatus, TrainingCourseStatus } from '@Api'
import { rememberPosition } from '../readingPosition'
import { TrainingPage } from './TrainingPage'

const hooks = vi.hoisted(() => ({
  courses: vi.fn(),
  detail: vi.fn(),
  overview: vi.fn(),
  account: vi.fn(),
  checkIn: vi.fn(),
  mutate: vi.fn(),
}))
vi.mock('../api/trainingLearnerApi', () => ({
  useTrainingCourses: hooks.courses,
  useTrainingCourseDetail: hooks.detail,
  useTrainingOverview: hooks.overview,
  trainingLearnerApi: { checkIn: hooks.checkIn },
}))
vi.mock('../../account/useCurrentAccount', () => ({ useCurrentAccount: hooks.account }))
vi.mock('../../../shared/useVNextPageTitle', () => ({ useVNextPageTitle: () => undefined }))

const learning = {
  id: 1,
  title: '数字信号',
  status: TrainingCourseStatus.Published,
  canLearn: true,
  lastStudiedAt: 2,
  chapterCount: 4,
  completedChapterCount: 1,
  tags: ['基础'],
  teachers: [{ realName: '林讲师' }],
}
const other = { id: 2, title: '历史手稿', status: TrainingCourseStatus.Published, tags: ['档案'] }
const chapters = [
  { id: 11, order: 35, title: '听写', isPublished: true },
  {
    id: 12,
    order: 25,
    title: '采样',
    summary: '比较两段观测记录。',
    isPublished: true,
    progressStatus: TrainingCourseProgressStatus.Learning,
  },
  { id: 13, order: 1, title: '导读', isPublished: true, progressStatus: TrainingCourseProgressStatus.Completed },
  { id: 18, order: 2, title: '未发布', isPublished: false, progressStatus: TrainingCourseProgressStatus.Learning },
]

function TestHistory() {
  const { search } = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <output aria-label="目录查询参数">{search}</output>
      <button onClick={() => navigate(-1)}>后退</button>
      <button onClick={() => navigate(1)}>前进</button>
    </>
  )
}
function catalog(url = '/') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <TrainingPage />
      <TestHistory />
    </MemoryRouter>
  )
}
beforeEach(() => {
  window.localStorage.clear()
  vi.clearAllMocks()
  hooks.account.mockReturnValue({ isTeacher: false, isAuthenticated: true })
  hooks.courses.mockReturnValue({ data: [learning, other] })
  hooks.detail.mockReturnValue({ data: { ...learning, chapters } })
  hooks.overview.mockReturnValue({ data: { checkedInToday: true, currentCheckInStreak: 4 }, mutate: hooks.mutate })
})
afterEach(() => vi.restoreAllMocks())

describe('培训目录', () => {
  it('401 隐藏旧课程并保留登录后的筛选条件和锚点', () => {
    hooks.courses.mockReturnValue({ data: [learning], error: { response: { status: 401 } } })
    const url = '/training?scope=learning&q=notes#start'
    catalog(url)
    expect(screen.getByRole('link', { name: '登录' })).toHaveAttribute('href', '/account/login?returnUrl=' + encodeURIComponent(url))
    expect(screen.queryByText(learning.title)).toBeNull()
    expect(hooks.overview).toHaveBeenCalledWith(false)
    expect(hooks.detail).not.toHaveBeenCalled()
  })

  it('403 明确说明访问权限，不反复引导登录', () => {
    hooks.courses.mockReturnValue({ error: { status: 403 } })
    catalog('/training')
    expect(screen.getByText('没有课程访问权限')).toBeVisible()
    expect(screen.queryByRole('link', { name: '登录' })).toBeNull()
  })

  it('目录故障时可重试原请求', async () => {
    const retry = vi.fn()
    hooks.courses.mockReturnValue({ error: { response: { status: 500 } }, mutate: retry })
    catalog('/training')
    expect(screen.getByText('课程加载失败')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '重试' }))
    await waitFor(() => expect(retry).toHaveBeenCalledOnce())
  })

  it('续读跳到已发布的进行中章节，画册只展示一份目录和真实的学员进度', () => {
    catalog()
    expect(screen.getByRole('heading', { level: 1, name: '培训' }).closest('header')).toBeNull()
    const resume = within(screen.getByRole('region', { name: '继续上次学习' }))
    expect(resume.getByText('第 2 章 · 采样')).toBeVisible()
    expect(resume.getByText('比较两段观测记录。')).toBeVisible()
    expect(resume.getByRole('link', { name: '继续学习' })).toHaveAttribute('href', '/training/courses/1/chapters/12')
    expect(resume.getByText('已完成 1 / 4 章')).toBeVisible()
    const grid = within(screen.getByRole('region', { name: '课程画册' }))
    expect(grid.getAllByRole('heading', { level: 2 })).toHaveLength(2)
    expect(grid.getByText('林讲师 · 4 章')).toBeVisible()
    expect(grid.getByText('25%')).toBeVisible()
    const meter = grid.getByRole('progressbar', { name: '课程进度' })
    expect(meter).toHaveAttribute('value', '1')
    expect(meter).toHaveAttribute('max', '4')
    expect(grid.getAllByRole('progressbar')).toHaveLength(1)
    expect(screen.queryByRole('heading', { name: /所有课程|学习足迹|授课与管理|最近学习/ })).toBeNull()
  })
  it('讲义卡在上传图下显示两个有效标签，课程完成后以回执取代进度条', () => {
    hooks.courses.mockReturnValue({ data: [
      { ...learning, tags: [' ', '#信号', '信号', '无线电', '第三种'], coverUrl: '/files/signal.jpg', completedChapterCount: 4 },
      { ...other, tags: [] },
    ] })
    catalog()
    const link = screen.getByRole('link', { name: '数字信号' })
    const card = within(link)
    const category = card.getByText('信号')
    const cover = card.getByAltText('')
    expect(cover.compareDocumentPosition(category) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(cover).toHaveAttribute('src', '/files/signal.jpg')
    expect(card.getByText('无线电')).toBeVisible()
    expect(card.queryByText(/#|第三种/)).toBeNull()
    expect(card.queryByRole('progressbar')).toBeNull()
    expect(link).toHaveAttribute('href', '/training/courses/1')
    expect(link).toHaveAccessibleDescription(/林讲师 · 4 章.*已完成/)
    expect(screen.getByRole('link', { name: '历史手稿' })).toHaveTextContent('历史手稿')
  })
  it('按账号比较本机与服务端最近阅读时间，同课多个进行中章节续回刚读的位置', () => {
    hooks.account.mockReturnValue({ isAuthenticated: true, user: { userId: 'reader-a' } })
    hooks.courses.mockReturnValue({ data: [learning, { ...learning, id: 2, lastStudiedAt: 500 }] })
    const multiple = chapters.map((ch) => ({ ...ch, progressStatus: TrainingCourseProgressStatus.Learning }))
    hooks.detail.mockImplementation((id: number) => ({ data: { ...learning, id, chapters: multiple } }))
    vi.spyOn(Date, 'now').mockReturnValue(600)
    rememberPosition('reader-a', 1, 11)
    rememberPosition('reader-b', 2, 11)
    const view = catalog()
    expect(screen.getByRole('link', { name: '继续学习' })).toHaveAttribute('href', '/training/courses/1/chapters/11')
    view.unmount()
    hooks.courses.mockReturnValue({ data: [learning, { ...learning, id: 2, lastStudiedAt: 700 }] })
    catalog()
    expect(screen.getByRole('link', { name: '继续学习' })).toHaveAttribute('href', '/training/courses/2/chapters/13')
  })
  it('没有进行中课程或可读章节时直接呈现目录，访客不请求签到或个人学习详情', () => {
    hooks.account.mockReturnValue({ isAuthenticated: false })
    hooks.courses.mockReturnValue({ data: [other] })
    hooks.overview.mockReturnValue({ data: undefined })
    catalog()
    expect(screen.queryByRole('region', { name: '继续上次学习' })).toBeNull()
    expect(screen.queryByRole('link', { name: '新建课程' })).toBeNull()
    expect(screen.queryByRole('button', { name: '学习中' })).toBeNull()
    expect(hooks.overview).toHaveBeenCalledWith(false)
    expect(hooks.detail).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: '历史手稿' })).toBeVisible()
  })
  it('失效或无可读章节的进度不会产生空横幅或失效链接', () => {
    hooks.detail.mockReturnValue({ data: { ...learning, chapters: [chapters[2], chapters[3]] } })
    catalog()
    expect(screen.queryByRole('region', { name: '继续上次学习' })).toBeNull()
    expect(screen.getByText('2 门课程')).toBeVisible()
  })
  it('旧课程只有汇总进度时提供真实首章起点，不推断上次章节', () => {
    hooks.detail.mockReturnValue({
      data: {
        ...learning,
        chapters: chapters.slice(0, 3).map((item) => ({ ...item, progressStatus: null, readPercent: 0 })),
      },
    })
    catalog()
    expect(screen.getByRole('link', { name: '从首章读起' })).toHaveAttribute('href', '/training/courses/1/chapters/13')
    expect(screen.queryByRole('link', { name: '继续学习' })).toBeNull()
  })
  it('兼容仅带已完成时间和阅读百分比的章记录', () => {
    hooks.detail.mockReturnValue({
      data: {
        ...learning,
        chapters: [
          { id: 40, isPublished: true, order: 1, title: '已读章', completedAt: 800 },
          { id: 41, isPublished: true, order: 2, title: '未读章' },
          { id: 42, isPublished: true, order: 3, title: '读到一半', readPercent: 60 },
        ],
      },
    })
    catalog()
    expect(screen.getByRole('link', { name: '继续学习' })).toHaveAttribute('href', '/training/courses/1/chapters/42')
  })
  it('目录为空时省略推荐区，保留有意义的空态', () => {
    hooks.courses.mockReturnValue({ data: [] })
    catalog()
    expect(screen.queryByRole('region', { name: '继续上次学习' })).toBeNull()
    expect(screen.getByText('暂无课程')).toBeVisible()
  })
  it('根据签到响应呈现连续天数，拒绝时可重试', async () => {
    hooks.overview.mockReturnValue({ data: { checkedInToday: false }, mutate: hooks.mutate })
    hooks.checkIn
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ checkedInToday: true, currentCheckInStreak: 5 })
    hooks.mutate.mockImplementationOnce((data) => {
      hooks.overview.mockReturnValue({ data, mutate: hooks.mutate })
    })
    const rendered = catalog()
    fireEvent.click(screen.getByRole('button', { name: '今日签到' }))
    await screen.findByRole('alert')
    fireEvent.click(screen.getByRole('button', { name: '今日签到' }))
    await waitFor(() =>
      expect(hooks.mutate).toHaveBeenCalledWith(
        { checkedInToday: true, currentCheckInStreak: 5 },
        { revalidate: false }
      )
    )
    rendered.rerender(
      <MemoryRouter>
        <TrainingPage />
        <TestHistory />
      </MemoryRouter>
    )
    expect(screen.getByRole('button', { name: '今日已签 · 连续 5 天' })).toBeDisabled()
    expect(screen.queryByRole('alert')).toBeNull()
  })
  it('我的课程按角色出现，续读选最近学习的课程，不受草稿或结课访问时间干扰', () => {
    hooks.account.mockReturnValue({ isTeacher: true, isAuthenticated: true })
    hooks.courses.mockReturnValue({
      data: [
        { ...learning, canEdit: true, completedChapterCount: 0, progressStatus: 'NotStarted', lastStudiedAt: 900 },
        { ...learning, id: 2, progressStatus: 'Completed', lastStudiedAt: 400 },
        { ...learning, id: 3, progressStatus: 'Learning', lastStudiedAt: 5 },
        { ...learning, id: 4, lastStudiedAt: 1 },
      ],
    })
    hooks.detail.mockReturnValue({ data: { ...learning, id: 3, title: '上次那门课', chapters } })
    catalog()
    expect(screen.getByRole('link', { name: '新建课程' })).toHaveAttribute('href', '/admin/courses/new')
    expect(screen.getByRole('link', { name: '继续学习' })).toHaveAttribute('href', '/training/courses/3/chapters/12')
    fireEvent.click(screen.getByRole('button', { name: '我讲授的' }))
    expect(screen.getByText('1 门课程')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '学习中' }))
    expect(screen.getByText('2 门课程')).toBeVisible()
  })
  it('搜索、范围和单个标签选择器可组合，连续操作与历史前进后退都保留筛选', () => {
    catalog()
    expect(screen.getByRole('button', { name: '今日已签 · 连续 4 天' })).toBeDisabled()
    const available = screen.getByRole('button', { name: '可报名' })
    const tag = screen.getByRole('combobox', { name: '课程标签' })
    const search = screen.getByRole('searchbox', { name: '搜索课程' })
    const readParams = () =>
      Object.fromEntries(new URLSearchParams(screen.getByLabelText('目录查询参数').textContent ?? ''))
    fireEvent.click(available)
    fireEvent.click(tag)
    fireEvent.click(screen.getByRole('option', { name: '档案' }))
    fireEvent.change(search, { target: { value: '手稿' } })
    expect(readParams()).toEqual({ scope: 'available', tag: '档案', q: '手稿' })
    expect(screen.getByText('1 门课程')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '后退' }))
    expect(readParams()).toEqual({ scope: 'available' })
    fireEvent.click(screen.getByRole('button', { name: '前进' }))
    expect(tag).toHaveTextContent('档案')
    fireEvent.change(search, { target: { value: '无匹配' } })
    expect(screen.getByText('没有符合条件的课程')).toBeVisible()
    fireEvent.click(tag)
    fireEvent.click(screen.getByRole('option', { name: '全部标签' }))
    expect(readParams()).toEqual({ scope: 'available', q: '无匹配' })
  })
  it('窄屏只露出一行工具条，在筛选按钮内切换范围与标签', () => {
    const native = window.matchMedia
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      ...native(query),
      matches: query === '(max-width: 740px)',
    }))
    catalog()
    const trigger = screen.getByRole('button', { name: '筛选课程' })
    expect(screen.queryByRole('combobox', { name: '课程标签' })).toBeNull()
    fireEvent.click(trigger)
    expect(screen.getByRole('group', { name: '课程范围' })).toHaveAttribute('data-orientation', 'vertical')
    fireEvent.click(screen.getByRole('button', { name: '可报名' }))
    fireEvent.click(screen.getByRole('combobox', { name: '课程标签' }))
    fireEvent.click(screen.getByRole('option', { name: '档案' }))
    fireEvent.keyDown(screen.getByRole('combobox', { name: '课程标签' }), { key: 'Escape' })
    expect(trigger).toHaveFocus()
    expect(screen.getByText('1 门课程')).toBeVisible()
  })
})
