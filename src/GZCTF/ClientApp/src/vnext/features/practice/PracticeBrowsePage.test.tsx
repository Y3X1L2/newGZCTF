import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PracticeBrowsePage } from './PracticeBrowsePage'

const mocks = vi.hoisted(() => ({ page: vi.fn(), isTeacher: true }))
vi.mock('./api/practiceApi', () => ({
  useExercisePage: mocks.page,
  isUnauthorized: (error: unknown) => (error as { status?: number } | null)?.status === 401,
}))
vi.mock('../account/useCurrentAccount', () => ({ useCurrentAccount: () => ({ isTeacher: mocks.isTeacher }) }))
vi.mock('../../shared/useVNextPageTitle', () => ({ useVNextPageTitle: vi.fn() }))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.isTeacher = true
  mocks.page.mockImplementation((_filter: string, page: number, pageSize: number) => ({ data: {
    items: [{ id: page, title: `page ${page}`, category: 'Web', difficulty: 'Baby', tags: [], solved: true }],
    total: 75, page, pageSize, tags: ['tag on another page'],
  }, isValidating: false }))
})

describe('practice catalog pagination', () => {
  it('sends all filters before paging, uses total count and requests only the next page', async () => {
    render(<MemoryRouter initialEntries={['/practice?page=2&q=search&tag=test&status=solved&category=Web&source=Game']}><PracticeBrowsePage /></MemoryRouter>)
    expect(mocks.page).toHaveBeenLastCalledWith('Search=search&Categories=Web&Tags=test&Solved=true&Sources=Game', 2, 20)
    expect(screen.getByText('2 / 4')).toBeVisible()
    expect(screen.getByText('共 75 道题目')).toBeVisible()
    expect(screen.queryByRole('combobox', { name: '每页题目数' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '下一页' }))
    await waitFor(() => expect(mocks.page).toHaveBeenLastCalledWith(expect.any(String), 3, 20))
    expect(screen.queryByText('page 2')).not.toBeInTheDocument()
    expect(screen.getByText('page 3')).toBeVisible()
  })

  it('sends both backend difficulties for the selected level and resets pagination', async () => {
    render(<MemoryRouter initialEntries={['/practice?page=2&pageSize=50']}><PracticeBrowsePage /></MemoryRouter>)
    fireEvent.change(screen.getByRole('slider', { name: '题目难度', hidden: true }), { target: { value: '3' } })
    await waitFor(() => expect(mocks.page).toHaveBeenLastCalledWith('Difficulties=Medium&Difficulties=Hard', 1, 50))
  })

  it('previews the closest difficulty while dragging and only requests it on release', () => {
    render(<MemoryRouter initialEntries={['/practice?page=2']}><PracticeBrowsePage /></MemoryRouter>)
    const slider = screen.getByRole('slider')
    const track = slider.parentElement!.firstElementChild!
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 0, 400, 20))
    Object.defineProperty(slider, 'setPointerCapture', { value: vi.fn() })
    const pointer = (clientX: number) => ({ pointerId: 1, isPrimary: true, button: 0, clientX })
    fireEvent.pointerDown(slider, pointer(10))
    fireEvent.pointerMove(slider, pointer(159))
    expect(slider).toHaveAttribute('aria-valuetext', '入门')
    fireEvent.pointerMove(slider, pointer(160))
    expect(slider).toHaveAttribute('aria-valuetext', '进阶')
    expect(mocks.page).toHaveBeenLastCalledWith('', 2, 20)
    fireEvent.pointerUp(slider, pointer(160))
    expect(mocks.page).toHaveBeenLastCalledWith('Difficulties=Easy&Difficulties=Normal', 1, 20)
    fireEvent.pointerDown(slider, pointer(405))
    fireEvent.keyDown(slider, { key: 'Escape' })
    fireEvent.pointerUp(slider, pointer(405))
    expect(slider).toHaveAttribute('aria-valuetext', '进阶')
    expect(mocks.page).toHaveBeenLastCalledWith('Difficulties=Easy&Difficulties=Normal', 1, 20)
    // 单击时保留原位置，松手后才能从这里滑向目标。
    fireEvent.pointerDown(slider, pointer(405))
    fireEvent.pointerMove(slider, pointer(404))
    expect(slider).toHaveAttribute('aria-valuetext', '进阶')
    fireEvent.pointerUp(slider, pointer(404))
    expect(slider).toHaveAttribute('aria-valuetext', '专家')
    expect(mocks.page).toHaveBeenLastCalledWith('Difficulties=Expert&Difficulties=Insane', 1, 20)
  })

  it('omits pagination for a single page of results', () => {
    const original = mocks.page.getMockImplementation()!
    mocks.page.mockImplementation((...args) => {
      const result = original(...args)
      return { ...result, data: { ...result.data, total: 8 } }
    })
    render(<MemoryRouter><PracticeBrowsePage /></MemoryRouter>)
    expect(screen.queryByRole('navigation', { name: '题库分页' })).not.toBeInTheDocument()
  })

  it('keeps exact difficulty deep links, categories and page when changing view', () => {
    render(<MemoryRouter initialEntries={['/practice?page=2&category=Web&category=IR&difficultyStars=7']}><PracticeBrowsePage /></MemoryRouter>)
    expect(screen.getByRole('slider', { name: '题目难度' })).toHaveAttribute('aria-valuetext', '自定义 挑战')
    expect(screen.getByRole('button', { name: 'Web', pressed: true })).toBeVisible()
    expect(screen.getByRole('button', { name: 'IR', pressed: false })).toBeVisible()
    expect(screen.getByRole('group', { name: '题目分类' }).querySelector('svg')).toBeNull()
    expect(screen.getByRole('list')).toHaveAttribute('data-view', 'list')
    fireEvent.click(screen.getByRole('button', { name: '网格' }))
    expect(screen.getByRole('list')).toHaveAttribute('data-view', 'grid')
    expect(mocks.page).toHaveBeenLastCalledWith('Categories=Web&Difficulties=Hard', 2, 20)
    fireEvent.click(screen.getByRole('button', { name: 'IR' }))
    expect(screen.getByRole('button', { name: 'IR', pressed: true })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Web', pressed: false })).toBeVisible()
    expect(mocks.page).toHaveBeenLastCalledWith('Categories=IR&Difficulties=Hard', 1, 20)
  })

  it('uses catalog-wide tags, replaces the keyword and retains status, direction and view', () => {
    render(<MemoryRouter initialEntries={['/practice?page=2&category=Web&view=grid']}><PracticeBrowsePage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: '未解' }))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'another' } })
    fireEvent.click(screen.getByRole('button', { name: 'tag on another page' }))
    expect(mocks.page).toHaveBeenLastCalledWith('Categories=Web&Tags=tag+on+another+page&Solved=false', 1, 20)
    expect(screen.getByRole('searchbox')).toHaveValue('')
    fireEvent.click(screen.getByRole('button', { name: '重置' }))
    expect(mocks.page).toHaveBeenLastCalledWith('', 1, 20)
    expect(screen.getByRole('list')).toHaveAttribute('data-view', 'grid')
  })

  it('only applies advanced choices on confirmation and marks each active level', () => {
    render(<MemoryRouter initialEntries={['/practice?page=2&status=solved']}><PracticeBrowsePage /></MemoryRouter>)
    const advanced = screen.getByRole('button', { name: '高级筛选' })
    fireEvent.click(advanced)
    fireEvent.click(screen.getByRole('checkbox', { name: '培训' }))
    expect(mocks.page).toHaveBeenLastCalledWith('Solved=true', 2, 20)
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /关闭/ }))
    fireEvent.click(advanced)
    expect(screen.getByRole('checkbox', { name: '培训' })).not.toBeChecked()
    for (const name of ['入门', '挑战', '赛事']) fireEvent.click(screen.getByRole('checkbox', { name }))
    fireEvent.click(screen.getByRole('button', { name: '应用筛选' }))
    expect(mocks.page).toHaveBeenLastCalledWith('Difficulties=Baby&Difficulties=Trivial&Difficulties=Medium&Difficulties=Hard&Solved=true&Sources=Game', 1, 20)
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '自定义 入门、挑战')
    fireEvent.click(screen.getByRole('button', { name: '专家' }))
    expect(mocks.page).toHaveBeenLastCalledWith('Difficulties=Expert&Difficulties=Insane&Solved=true&Sources=Game', 1, 20)
  })

  it('omits source filters for learners and keeps course associations out of the index', () => {
    mocks.isTeacher = false
    mocks.page.mockReturnValue({ data: {
      items: [{ id: 1, title: '示例', category: 'Web', tags: ['training:3', '编码', ' 编码 '] }],
      page: 1, pageSize: 20, total: 1, tags: ['training:3', '编码'],
    } })
    render(<MemoryRouter initialEntries={['/practice?source=Game']}><PracticeBrowsePage /></MemoryRouter>)
    expect(mocks.page).toHaveBeenLastCalledWith('', 1, 20)
    fireEvent.click(screen.getByRole('button', { name: '知识点' }))
    expect(screen.getByText('知识点索引 · 1')).toBeVisible()
    expect(screen.queryByText(/training:/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '高级筛选' }))
    expect(screen.queryByText('题目来源')).toBeNull()
  })

  it('asks guests to sign in instead of reporting a broken catalog', () => {
    mocks.page.mockReturnValue({ data: undefined, error: Object.assign(new Error('请先登录。'), { status: 401 }), isValidating: false })
    render(<MemoryRouter initialEntries={['/practice?category=Web']}><PracticeBrowsePage /></MemoryRouter>)
    expect(screen.getByText('登录后查看题库')).toBeVisible()
    expect(screen.queryByText('题库加载失败')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '登录' })).toHaveAttribute('href', '/account/login?returnUrl=%2Fpractice%3Fcategory%3DWeb')
    expect(screen.queryByRole('searchbox', { name: '搜索题目' })).not.toBeInTheDocument()
  })

  it('keeps the outage message for other failures', () => {
    mocks.page.mockReturnValue({ data: undefined, error: Object.assign(new Error('boom'), { status: 503 }), isValidating: false })
    render(<MemoryRouter><PracticeBrowsePage /></MemoryRouter>)
    expect(screen.getByText('题库加载失败')).toBeVisible()
    expect(screen.queryByText(/共 .* 道题目/)).not.toBeInTheDocument()
  })

  it('shows stamped subjects, visible knowledge tags, difficulty and split statistics on the cards', () => {
    mocks.page.mockReturnValue({ data: {
      items: [
        { id: 1, title: '编码手记', category: 'Crypto', difficulty: 'Easy', tags: ['training:17', '编码', '字节序', '校验', '多余标签'], solved: true, acceptedCount: 3, submissionCount: 12 },
        { id: 2, title: '档案盒', category: 'Misc', difficulty: 'Expert', type: 'DynamicContainer', tags: [' training:9 ', '日志'], solved: false, acceptedCount: 0, submissionCount: 0 },
        { id: 3, title: '旧题', category: null, difficulty: null, tags: null, acceptedCount: 0, submissionCount: 5 },
      ],
      total: 3, page: 1, pageSize: 20, tags: [],
    } })
    render(<MemoryRouter initialEntries={['/practice?view=grid']}><PracticeBrowsePage /></MemoryRouter>)
    const solved = screen.getByRole('link', { name: /编码手记/ })
    const open = screen.getByRole('link', { name: /档案盒/ })
    const old = screen.getByRole('link', { name: /旧题/ })
    expect(solved).toHaveAttribute('href', '/practice/challenge/1')
    expect(solved.querySelector('[data-line-spot="crypto"]')?.closest('[data-palette]')).toHaveAttribute('data-palette', 'peach')
    expect(open.querySelector('[data-line-spot="misc"]')?.closest('[data-palette]')).toHaveAttribute('data-palette', 'sand')
    expect(within(solved).getByText('进阶')).toHaveAttribute('data-tone', 'sand')
    expect(within(open).getByText('专家')).toHaveAttribute('data-tone', 'amber')
    expect(within(solved).getByText('已完成')).toBeVisible()
    expect(within(open).queryByText('已完成')).not.toBeInTheDocument()
    expect(within(solved).getAllByRole('listitem').map((tag) => tag.textContent)).toEqual(['编码', '字节序', '校验'])
    expect(within(open).getAllByRole('listitem').map((tag) => tag.textContent)).toEqual(['日志', '动态环境'])
    expect(within(old).queryByRole('list', { name: '知识点' })).not.toBeInTheDocument()
    expect(within(solved).getByText('3 人解出')).toBeVisible()
    expect(within(solved).getByText('通过率 25%')).toBeVisible()
    expect(within(open).getByText('暂无人解出')).toBeVisible()
    expect(within(open).queryByText(/通过率/)).not.toBeInTheDocument()
    expect(within(old).getByText('通过率 0%')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '列表' }))
    const row = screen.getByRole('link', { name: /编码手记/ })
    expect(row.querySelector('[data-line-spot="crypto"]')).toHaveAttribute('aria-hidden', 'true')
    expect(within(row).getByText('Crypto')).toBeVisible()
    expect(within(row).getByText('进阶')).toBeVisible()
    expect(within(row).getByText('3 人解出')).toBeVisible()
    expect(within(row).getByText('通过率 25%')).toBeVisible()
    expect(within(row).getByText('已完成')).toBeVisible()
  })
})
