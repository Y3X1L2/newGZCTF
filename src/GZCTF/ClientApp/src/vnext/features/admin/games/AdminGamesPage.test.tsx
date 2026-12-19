import { fireEvent, render, screen, within } from '@testing-library/react'
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { SWRConfig } from 'swr'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GameType, type GameInfoModel } from '@Api'
import { useAdminListBack } from '../shared/useAdminListNavigation'
import { AdminGamesPage } from './AdminGamesPage'

const api = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), importGame: vi.fn() }))
vi.mock('../api', () => ({
  gameAdminApi: api,
  adminGameKeys: { list: () => ['games'] },
}))
vi.mock('../../../shared/useVNextPageTitle', () => ({ useVNextPageTitle: vi.fn() }))

function choose(label: string, name: string) {
  fireEvent.click(screen.getByRole('combobox', { name: label }))
  fireEvent.click(screen.getByRole('option', { name }))
}

function Overview() {
  const { pathname } = useLocation()
  const { back } = useAdminListBack('/admin/games')
  return (
    <>
      <div>{pathname} {back.to.search}</div>
      <Link {...back}>返回赛事列表</Link>
    </>
  )
}

function mount(search = '') {
  render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <MemoryRouter initialEntries={['/admin/games' + search]}>
        <Routes>
          <Route path="/admin/games" element={<AdminGamesPage />} />
          <Route path="/admin/games/:id/overview" element={<Overview />} />
        </Routes>
      </MemoryRouter>
    </SWRConfig>
  )
}

const ended = Array.from({ length: 100 }, (_, index) =>
  ({ id: index + 1, title: `比赛 ${index + 1}`, start: 100, end: 200 + index })
)

function mockList(items: GameInfoModel[]) {
  api.list.mockImplementation(async ({ page, pageSize }) => ({
    items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length,
  }))
}

describe('AdminGamesPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockList(ended.slice(0, 40))
  })

  it('orders the entire catalog before paging, and filters cached pages together', async () => {
    const now = Date.now()
    mockList([
      ...ended,
      { id: 101, title: '下一场', start: now + 60_000, end: now + 120_000 },
      { id: 102, title: '决赛', summary: 'Web', hidden: true, gameType: GameType.AWDP, start: now, end: now + 60_000 },
    ])
    mount()
    await screen.findByText('决赛')
    const rows = screen.getAllByRole('row')
    expect(rows[1]).toHaveTextContent('决赛')
    expect(rows[2]).toHaveTextContent('下一场')
    expect(rows[3]).toHaveTextContent('比赛 100')
    expect(rows[4]).toHaveTextContent('比赛 99')
    const menu = within(screen.getByRole('navigation', { name: '赛事目录' }))
    expect(menu.getByRole('link', { current: 'page' })).toHaveTextContent('全部赛事102')
    expect(menu.getByRole('link', { name: /已结束/ })).toHaveTextContent('已结束100')
    expect(screen.queryByRole('combobox', { name: '筛选比赛状态' })).toBeNull()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'web' } })
    choose('筛选赛制', 'AWDP')
    fireEvent.click(menu.getByRole('link', { name: /进行中/ }))
    choose('筛选可见性', '公开')
    expect(screen.getByText('没有匹配的比赛')).toBeVisible()
    expect(menu.getByRole('link', { current: 'page' })).toHaveTextContent('进行中0')
    choose('筛选可见性', '隐藏')
    expect(screen.getByText('决赛')).toBeVisible()
    expect(menu.getByRole('link', { current: 'page' })).toHaveTextContent('进行中1')
    expect(screen.queryByText('1 条记录')).toBeNull()
    expect(api.list).toHaveBeenCalledTimes(2)
  })

  it('restores the filtered page, scroll position and keyboard focus on return', async () => {
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    mount('?status=ended&page=2')
    const row = await screen.findByRole('row', { name: /比赛 10/ })
    fireEvent.keyDown(row, { key: 'Enter' })
    expect(await screen.findByText('/admin/games/10/overview ?status=ended&page=2')).toBeVisible()
    fireEvent.click(screen.getByRole('link', { name: '返回赛事列表' }))
    expect(await screen.findByRole('row', { name: /比赛 10/ })).toHaveFocus()
    expect(scroll).toHaveBeenCalledWith({ top: window.scrollY, behavior: 'instant' })
    scroll.mockRestore()
  })

  it('keeps sibling totals and clears the page when selecting a schedule view', async () => {
    mount('?q=比赛&visibility=public&status=ended&page=2')
    await screen.findByText('比赛 10')
    const running = screen.getByRole('link', { name: /进行中/ })
    expect(running).toHaveAttribute('href', '/admin/games?q=%E6%AF%94%E8%B5%9B&visibility=public&status=running')
    fireEvent.click(running)
    expect(screen.getByText('没有匹配的比赛')).toBeVisible()
    expect(screen.getByRole('link', { name: /已结束/ })).toHaveTextContent('已结束40')
    fireEvent.click(screen.getByRole('link', { name: /全部赛事/ }))
    expect(screen.getByText('比赛 40')).toBeVisible()
    expect(screen.getByRole('searchbox')).toHaveValue('比赛')
  })

  it('reports incomplete data and retries without displaying a partial catalog', async () => {
    api.list.mockResolvedValueOnce({ items: ended, total: 101 }).mockRejectedValueOnce(new Error('读取中断'))
    mount()
    expect(await screen.findByText('读取中断')).toBeVisible()
    expect(screen.queryByRole('table')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '重试' }))
    expect(await screen.findByText('比赛 40')).toBeVisible()
  })

  it('creates a hidden game in one form after validating the time range', async () => {
    api.create.mockResolvedValue({ id: 90 })
    mount('?visibility=public')
    fireEvent.click(screen.getByRole('button', { name: '新建比赛' }))
    const dialog = within(screen.getByRole('dialog', { name: '新建比赛' }))
    const advanced = dialog.getByRole('button', { name: '高级选项' })
    expect(advanced).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(advanced)
    expect(advanced).toHaveAttribute('aria-expanded', 'true')
    expect(dialog.getByLabelText('比赛摘要')).toBeVisible()
    fireEvent.click(advanced)
    expect(dialog.getByLabelText('比赛摘要')).not.toBeVisible()
    fireEvent.change(dialog.getByLabelText(/比赛名称/), { target: { value: ' 新比赛 ' } })
    choose('比赛赛制', '理论考试')
    fireEvent.change(dialog.getByLabelText(/开始时间/), { target: { value: '2027-01-01T09:00' } })
    fireEvent.change(dialog.getByLabelText(/结束时间/), { target: { value: '2027-01-01T09:00' } })
    const submit = dialog.getByRole('button', { name: '创建比赛' })
    fireEvent.click(submit)
    expect(api.create).not.toHaveBeenCalled()
    expect(dialog.getByRole('alert')).toHaveTextContent('比赛结束时间必须晚于开始时间')
    fireEvent.change(dialog.getByLabelText(/结束时间/), { target: { value: '2027-01-01T12:00' } })
    fireEvent.click(submit)
    expect(await screen.findByText('/admin/games/90/overview ?visibility=public')).toBeVisible()
    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({
      title: '新比赛', gameType: GameType.Theory, hidden: true,
    }))
  })

  it('opens the overview after importing a game', async () => {
    api.importGame.mockResolvedValue(91)
    mount('?page=2')
    fireEvent.click(screen.getByRole('button', { name: '导入比赛' }))
    const file = new File(['data'], 'game.zip', { type: 'application/zip' })
    fireEvent.change(screen.getByLabelText('比赛 ZIP 包'), { target: { files: [file] } })
    expect(screen.getByText('game.zip')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '确认导入' }))
    expect(await screen.findByText('/admin/games/91/overview ?page=2')).toBeVisible()
  })
})
