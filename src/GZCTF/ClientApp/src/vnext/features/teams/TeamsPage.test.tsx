import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TeamsPage } from './TeamsPage'

const api = vi.hoisted(() => ({
  account: vi.fn(),
  useCurrentTeams: vi.fn(),
  useTeamDetails: vi.fn(),
  useTeamJoinRequests: vi.fn(),
  useTeamInviteCode: vi.fn(),
  useTeamSearch: vi.fn(),
  teamApi: { update: vi.fn(), kickMember: vi.fn(), transferCaptain: vi.fn(), refreshInviteCode: vi.fn() },
  dossier: vi.fn(),
}))
vi.mock('./teamApi', () => api)
vi.mock('./useTeamDossierAnalytics', () => ({ useTeamDossierAnalytics: api.dossier }))
vi.mock('./TeamDossierAnalytics', () => ({ TeamDossierAnalytics: () => null }))
vi.mock('../account/useCurrentAccount', () => ({
  useCurrentAccount: api.account,
}))
vi.mock('../../shared/useVNextPageTitle', () => ({ useVNextPageTitle: () => {} }))

const teams = [
  {
    id: 11,
    locked: true,
    bio: '随时校对彼此的观察记录。',
    name: '墨线',
    members: [
      { id: 'self', userName: '林', captain: true },
      { id: 'fern', userName: '青蕨', bio: '记录赛场上的每次尝试。', captain: false },
    ],
  },
  {
    id: 22,
    name: '星图',
    members: [
      { id: 'self', userName: '林', captain: false },
      { id: 'another', userName: '云', captain: true },
    ],
  },
]
function History() {
  const location = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <output aria-label="当前地址">{location.pathname + location.search}</output>
      <button onClick={() => navigate(-1)}>历史后退</button>
    </>
  )
}
function open(url = '/teams') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <TeamsPage />
      <History />
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  api.account.mockReturnValue({ isAuthenticated: true, user: { userId: 'self' } })
  api.useCurrentTeams.mockReturnValue({ data: teams, mutate: vi.fn() })
  api.useTeamDetails.mockImplementation((id) => ({ data: teams.find((t) => t.id === id), mutate: vi.fn() }))
  api.useTeamInviteCode.mockReturnValue({})
  api.useTeamJoinRequests.mockReturnValue({ data: [], mutate: vi.fn() })
  api.useTeamSearch.mockReturnValue({})
  api.dossier.mockImplementation((team) =>
    team.id === 11 ? { members: { fern: { directions: ['Web', 'Crypto'], solvedCount: 6 } } } : { members: {} }
  )
})
afterEach(() => vi.restoreAllMocks())

describe('战队档案', () => {
  it('直达档案，切队更新署名与权限，浏览器后退还原原队', () => {
    open()
    expect(screen.getByRole('heading', { level: 1, name: '墨线' })).toBeVisible()
    expect(screen.queryByRole('navigation', { name: '选择战队' })).toBeNull()
    expect(screen.queryByRole('textbox', { name: '邀请码' })).toBeNull()
    expect(api.useTeamInviteCode).toHaveBeenLastCalledWith(11, false)
    const teamHeader = screen.getByRole('heading', { level: 1, name: '墨线' }).closest('header')
    expect(teamHeader).not.toHaveTextContent(/正式成员|累计参赛|团队解出/)
    expect(teamHeader).toHaveTextContent('已锁定')
    expect(teamHeader).toContainElement(screen.getByText(teams[0].bio!))
    const trigger = screen.getByRole('combobox', { name: '切换战队' })
    fireEvent.click(trigger)
    expect(screen.getByRole('option', { name: '墨线' })).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(screen.getByRole('option', { name: '星图' }))
    expect(trigger).toHaveFocus()
    expect(screen.getByLabelText('当前地址')).toHaveTextContent('/teams?team=22')
    expect(screen.getByRole('heading', { level: 1, name: '星图' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '更多战队操作' }))
    expect(screen.queryByRole('menuitem', { name: '战队设置' })).toBeNull()
    expect(screen.getByRole('menuitem', { name: '退出战队' })).toBeVisible()
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
    expect(screen.queryByText('已锁定')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '历史后退' }))
    expect(screen.getByRole('heading', { level: 1, name: '墨线' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '更多战队操作' }))
    expect(screen.getByRole('menuitem', { name: '战队设置' })).toBeVisible()
    expect(screen.queryByRole('menuitem', { name: '退出战队' })).toBeNull()
  })

  it('队旗仅展示头像，加载失败时回退到队徽，在战队设置里预览头像', () => {
    api.useTeamDetails.mockReturnValue({ data: { ...teams[0], avatar: '/logo.png' } })
    const { container } = open()
    const image = container.querySelector<HTMLImageElement>('[data-large] img')!
    expect(image).toHaveAttribute('src', '/logo.png')
    expect(image.closest('button, a')).toBeNull()
    fireEvent.error(image)
    expect(container.querySelector('[data-large] svg')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '更多战队操作' }))
    fireEvent.click(screen.getByRole('menuitem', { name: '战队设置' }))
    const settings = within(screen.getByRole('dialog', { name: '战队设置' }))
    expect(settings.getByAltText('')).toHaveAttribute('src', '/logo.png')
    expect(settings.getByLabelText('选择图片')).toBeVisible()
  })

  it('隐去单队切换器，在成员名片展现专长，移交与移出分别要求确认', () => {
    api.useCurrentTeams.mockReturnValue({ data: teams.slice(0, 1) })
    const { container } = open()
    expect(screen.queryByRole('combobox', { name: '切换战队' })).toBeNull()
    expect(container.querySelector('[data-crafted-spot="paper-plane"]')).toBeNull()
    const fern = within(screen.getByRole('article', { name: '青蕨' }))
    expect(fern.getByRole('link', { name: '青蕨' })).toHaveAttribute('href', '/users/fern')
    expect(fern.getByText('Web · Crypto')).toBeVisible()
    expect(fern.getByText('近一年解出 6 题')).toBeVisible()
    expect(within(screen.getByRole('article', { name: '林' })).getByText('队长')).toBeVisible()
    for (const [action, confirmation] of [
      ['移交队长', '将队长转让给 青蕨？'],
      ['移出战队', '移出成员 青蕨？'],
    ]) {
      fireEvent.click(fern.getByRole('button', { name: '青蕨的成员操作' }))
      fireEvent.click(screen.getByRole('menuitem', { name: action }))
      fireEvent.click(within(screen.getByRole('dialog', { name: confirmation })).getByRole('button', { name: '取消' }))
    }
    expect(api.teamApi.kickMember).not.toHaveBeenCalled()
    expect(api.teamApi.transferCaptain).not.toHaveBeenCalled()
  })

  it('只允许队长通过直链进入管理面板，审核列表和邀请分别按需读取', () => {
    const view = open('/teams?team=22&tab=settings')
    expect(screen.queryByRole('dialog', { name: '战队设置' })).toBeNull()
    expect(api.useTeamInviteCode).toHaveBeenLastCalledWith(22, false)
    expect(api.useTeamJoinRequests).toHaveBeenLastCalledWith(22, false)
    view.unmount()
    open('/teams?team=11&tab=requests')
    expect(within(screen.getByRole('dialog', { name: '入队申请' })).getByText('暂无待处理申请')).toBeVisible()
    expect(api.useTeamJoinRequests).toHaveBeenLastCalledWith(11, true)
  })

  it('打开邀请时才请求凭证，刷新前先确认，长邀请码可以全部选中', () => {
    const code = 'x'.repeat(150)
    api.useTeamInviteCode.mockReturnValue({ data: code })
    open()
    fireEvent.click(screen.getByRole('button', { name: '邀请队员' }))
    expect(api.useTeamInviteCode).toHaveBeenLastCalledWith(11, true)
    const modal = screen.getByRole('dialog', { name: '邀请队员' })
    const input = within(modal).getByRole('textbox', { name: '邀请码' }) as HTMLInputElement
    fireEvent.focus(input)
    expect(input.selectionEnd! - input.selectionStart!).toBe(code.length)
    fireEvent.click(within(modal).getByRole('button', { name: '刷新邀请码' }))
    fireEvent.click(within(screen.getByRole('dialog', { name: '刷新邀请码？' })).getByRole('button', { name: '取消' }))
    expect(api.teamApi.refreshInviteCode).not.toHaveBeenCalled()
    fireEvent.click(within(modal).getByRole('button', { name: '关闭' }))
    expect(api.useTeamInviteCode).toHaveBeenLastCalledWith(11, false)
  })

  it('队长可从空宣言进入设置并管理资料、队徽、移交与解散', () => {
    api.useTeamDetails.mockReturnValue({ data: { ...teams[0], bio: ' ' } })
    open()
    fireEvent.click(screen.getByRole('button', { name: '写下战队宣言 →' }))
    const settings = within(screen.getByRole('dialog', { name: '战队设置' }))
    expect(settings.getByRole('textbox', { name: /战队名称/ })).toBeVisible()
    expect(settings.getByRole('textbox', { name: '战队宣言' })).toBeVisible()
    expect(settings.getByLabelText('选择图片')).toBeInTheDocument()
    expect(settings.getByRole('button', { name: '移交队长' })).toBeVisible()
    expect(settings.getByRole('button', { name: '解散战队' })).toBeVisible()
  })

  it('在设置抽屉保存改动，失败时保留表单可重试', async () => {
    api.teamApi.update.mockRejectedValueOnce(new Error('修改失败')).mockResolvedValueOnce({})
    open('/teams?team=11&tab=settings')
    const drawer = within(screen.getByRole('dialog', { name: '战队设置' }))
    const bio = drawer.getByRole('textbox', { name: '战队宣言' })
    fireEvent.change(bio, { target: { value: '记录彼此的发现。' } })
    fireEvent.click(drawer.getByRole('button', { name: '保存资料' }))
    await drawer.findByRole('alert')
    expect(bio).toHaveValue('记录彼此的发现。')
    fireEvent.click(drawer.getByRole('button', { name: '保存资料' }))
    await waitFor(() => expect(drawer.getByText('战队资料已保存。')).toBeVisible())
    expect(api.teamApi.update).toHaveBeenLastCalledWith(11, { name: '墨线', bio: '记录彼此的发现。' })
  })

  it('未登录时三种引导都保留登录后的目标，空战队的引导可以立即使用', () => {
    api.account.mockReturnValue({ isAuthenticated: false, isLoading: false })
    const guest = open()
    expect(guest.container.querySelector('[data-crafted-spot="paper-plane"]')).toBeInTheDocument()
    for (const [label, intent] of [
      ['搜索公开战队', 'search'],
      ['邀请码加入', 'code'],
      ['创建战队', 'create'],
    ]) {
      const target = screen.getByRole('link', { name: label }).getAttribute('href')!
      expect(new URL(target, 'http://localhost').searchParams.get('returnUrl')).toBe(`/teams?action=${intent}`)
    }
    guest.unmount()
    api.account.mockReturnValue({ isAuthenticated: true, user: { userId: 'self' } })
    api.useCurrentTeams.mockReturnValue({ data: [] })
    const empty = open('/teams?action=search')
    expect(empty.container.querySelector('[data-crafted-spot="paper-plane"]')).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: '战队名称或 ID' })).toBeVisible()
    expect(screen.getByLabelText('当前地址')).toHaveTextContent(/^\/teams$/)
    fireEvent.click(screen.getByRole('button', { name: '取消' }))
    fireEvent.click(screen.getByRole('button', { name: '创建战队' }))
    expect(screen.getByRole('dialog', { name: '创建战队' })).toBeVisible()
  })

  it('邀请码和公开搜索各自打开相应表单', () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: '更多战队操作' }))
    fireEvent.click(screen.getByRole('menuitem', { name: '邀请码加入' }))
    const dialog = screen.getByRole('dialog', { name: '加入战队' })
    expect(within(dialog).getByRole('textbox', { name: /邀请码/ })).toBeVisible()
    fireEvent.click(within(dialog).getByRole('button', { name: '取消' }))
    fireEvent.click(screen.getByRole('button', { name: '更多战队操作' }))
    fireEvent.click(screen.getByRole('menuitem', { name: '搜索公开战队' }))
    expect(within(dialog).getByRole('searchbox', { name: '战队名称或 ID' })).toBeVisible()
  })
})
