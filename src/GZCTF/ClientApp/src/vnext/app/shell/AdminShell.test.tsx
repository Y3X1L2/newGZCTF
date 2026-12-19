import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GameType } from '@Api'
import { GameAdminShell } from '../../features/admin/games/GameAdminShell'
import { VNextThemeProvider } from '../VNextThemeProvider'
import { AdminShell } from './AdminShell'

const { account, game, mutate } = vi.hoisted(() => ({ account: vi.fn(), game: vi.fn(), mutate: vi.fn() }))
vi.mock('../../features/admin/games/useAdminGames', () => ({ useAdminGame: game }))
vi.mock('../../features/admin/games/useGameOperations', () => ({ useAdminGameParticipations: () => ({ participations: [] }) }))
vi.mock('../../features/account/useCurrentAccount', () => ({
  roleLabel: () => '管理员',
  useAccountLogout: () => vi.fn(),
  useCurrentAccount: account,
}))
vi.mock('@Hooks/useConfig', () => ({ useConfig: () => ({ config: {} }) }))

function Login() {
  return <span>{new URLSearchParams(useLocation().search).get('returnUrl')}</span>
}

function renderShell(path: string) {
  const router = createMemoryRouter([{ path: '*', element: (
    <VNextThemeProvider>
      <Routes>
        <Route path="admin" element={<AdminShell />}>
          <Route path="games/:gameId" element={<GameAdminShell />}>
            <Route path="*" element={<h1>管理内容</h1>} />
          </Route>
          <Route path="*" element={<h1>管理内容</h1>} />
        </Route>
        <Route path="account/login" element={<Login />} />
      </Routes>
    </VNextThemeProvider>
  ) }], { initialEntries: [path] })
  render(<RouterProvider router={router} />)
}

describe('AdminShell', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    game.mockReturnValue({ game: { title: '校赛', gameType: GameType.Mixed } })
    account.mockReturnValue({ user: { userName: 'demo' }, isAdmin: true })
  })
  afterEach(() => vi.restoreAllMocks())

  it.each([
    ['/admin/games/1/teamlab', '赛事'],
    ['/admin/teamlab', '资源'],
    ['/admin/nodes/4', '系统'],
    ['/admin/exercises/1', '教学'],
    ['/admin/student-groups', '组织'],
  ])('selects one module for %s', (path, current) => {
    renderShell(path)
    const modules = within(screen.getByRole('navigation', { name: '管理模块' }))
    expect(modules.getAllByRole('link', { current: 'page' })).toEqual([modules.getByRole('link', { name: current })])
    expect(screen.queryByRole('navigation', { name: '主要模块' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '返回前台' })).toHaveAttribute('href', '/')
  })

  it.each([
    [GameType.Jeopardy, ['CTF 题目']],
    [GameType.Theory, ['理论试卷']],
    [GameType.AWDP, ['AWDP 服务']],
    [GameType.Penetration, ['渗透演练']],
    [GameType.Mixed, ['CTF 题目', '理论试卷', 'AWDP 服务', '渗透演练']],
  ] as const)('limits the selected game menu to its format (%s)', (gameType, extra) => {
    game.mockReturnValue({ game: { title: '校赛', gameType } })
    renderShell('/admin/games/37/info')
    const section = within(screen.getByRole('navigation', { name: '校赛' }))
    expect(section.getAllByRole('link').map(link => link.textContent)).toEqual([
      '返回赛事列表', '赛务总览', '参赛队伍', '比赛公告', ...extra, '成绩与资料', '比赛设置',
    ])
    expect(section.getByRole('link', { current: 'page' })).toHaveAttribute('href', '/admin/games/37/info')
  })

  it.each([
    ['phases', '比赛设置'], ['divisions', '比赛设置'], ['theory-results', '成绩与资料'], ['challenges/5', 'CTF 题目'],
  ])('keeps a single parent selected on a deep link to %s', (route, label) => {
    renderShell('/admin/games/37/' + route)
    const menu = within(screen.getByRole('navigation', { name: '校赛' }))
    expect(menu.getByRole('link', { current: 'page' })).toHaveTextContent(label)
  })

  it('keeps the same game identity and menu across the overview and subpages', async () => {
    const user = userEvent.setup()
    renderShell('/admin/games/37/overview')
    const sidebar = screen.getByRole('complementary')
    expect(within(sidebar).queryByText('校赛')).toBeNull()
    const menu = within(sidebar).getByRole('navigation', { name: '校赛' })
    const rail = within(menu).getByRole('link', { name: '赛务总览' }).parentElement
    for (const name of ['参赛队伍', '比赛公告', '赛务总览']) {
      expect(within(menu).getByRole('link', { name }).parentElement).toBe(rail)
      await user.click(within(menu).getByRole('link', { name }))
      expect(within(sidebar).queryByText('校赛')).toBeNull()
      expect(within(sidebar).getByRole('navigation', { name: '校赛' })).toBe(menu)
      expect(within(menu).getByRole('link', { current: 'page' })).toHaveTextContent(name)
    }
  })

  it('only shows the selected section and hides the sidebar on the overview', async () => {
    const user = userEvent.setup()
    renderShell('/admin/teams')
    const nav = within(screen.getByRole('navigation', { name: '管理模块' }))
    expect(screen.getByRole('link', { name: '战队管理', current: 'page' })).toBeVisible()
    await user.click(nav.getByRole('link', { name: '教学' }))
    expect(screen.queryByRole('link', { name: '战队管理' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '练习题库', current: 'page' })).toBeVisible()
    expect(screen.getByRole('link', { name: '课程管理' })).toHaveAttribute('href', '/admin/courses')
    await user.click(nav.getByRole('link', { name: '概览' }))
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })

  it('keeps teacher navigation inside course management', () => {
    account.mockReturnValue({ user: { userName: 'teacher' }, isTeacher: true })
    renderShell('/admin/courses/1/chapters')
    const nav = within(screen.getByRole('navigation', { name: '管理模块' }))
    expect(nav.getByRole('link', { name: '教学' })).toHaveAttribute('href', '/admin/courses')
    expect(nav.queryByRole('link', { name: '系统' })).toBeNull()
    expect(screen.getByText('管理内容')).toBeVisible()
  })

  it('retains the full return URL when a session expires', () => {
    account.mockReturnValue({ error: { response: { status: 401 } } })
    const path = '/admin/games/1/review?q=a%26b&page=2#pending'
    renderShell(path)
    expect(screen.getByText(path)).toBeVisible()
    expect(screen.queryByText('管理内容')).not.toBeInTheDocument()
  })

  it.each([{ user: { userName: 'teacher' }, isTeacher: true }, { error: { status: 403 } }, { user: { userName: 'member' }, isAdmin: false }])(
    'prevents unauthorized access without sending the user back to login',
    result => {
      account.mockReturnValue(result)
      renderShell('/admin/users')
      expect(screen.getByText('没有管理权限')).toBeVisible()
      expect(screen.queryByText('管理内容')).not.toBeInTheDocument()
    }
  )

  it('offers a retry after a profile lookup failure', async () => {
    account.mockReturnValue({ error: new Error('offline'), mutate })
    renderShell('/admin/dashboard')
    await userEvent.setup().click(screen.getByRole('button', { name: '重试' }))
    expect(mutate).toHaveBeenCalledOnce()
    expect(screen.queryByText('管理内容')).not.toBeInTheDocument()
  })
})
