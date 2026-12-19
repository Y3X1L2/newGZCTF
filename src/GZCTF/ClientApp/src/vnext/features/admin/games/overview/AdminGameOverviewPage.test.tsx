import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { SWRConfig } from 'swr'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AwdpRoundStatus, GameType, NoticeType, ParticipationStatus } from '@Api'
import { normalizeAwdpStatus } from '../../../awdp/awdpDomain'
import { gameAdminApi, gameOperationsAdminApi } from '../../api'
import { awdpAdminApi } from '../../awdp/api/awdpAdminApi'
import type { GameAdminOutletContext } from '../GameAdminShell'
import AdminGameOverviewPage from './AdminGameOverviewPage'

vi.mock('../../../../shared/useVNextPageTitle', () => ({ useVNextPageTitle: vi.fn() }))

function mount(now: number, gameType = GameType.Jeopardy) {
  const context: GameAdminOutletContext = {
    game: { id: 42, title: '测试比赛', gameType, start: 100, end: 200, hidden: true },
    now,
    returnToList: vi.fn(),
    mutateGame: vi.fn().mockResolvedValue(undefined),
  }
  render(
    <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
      <MemoryRouter>
        <Routes>
          <Route element={<Outlet context={context} />}>
            <Route index element={<AdminGameOverviewPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </SWRConfig>
  )
}

describe('AdminGameOverviewPage', () => {
  beforeEach(() => {
    vi.spyOn(gameOperationsAdminApi, 'listParticipations').mockResolvedValue([])
    vi.spyOn(gameOperationsAdminApi, 'listNotices').mockResolvedValue([])
    vi.spyOn(gameOperationsAdminApi, 'listPhases').mockResolvedValue([])
    vi.spyOn(gameAdminApi, 'listChallenges').mockResolvedValue([])
    vi.spyOn(awdpAdminApi, 'status').mockResolvedValue(normalizeAwdpStatus({
      currentRound: 3, status: AwdpRoundStatus.PatchPhase,
    }))
  })
  afterEach(() => vi.restoreAllMocks())

  it('links directly to pending applications before the start', async () => {
    vi.mocked(gameOperationsAdminApi.listParticipations).mockResolvedValue([
      { id: 1, team: {}, registeredMembers: [], status: ParticipationStatus.Pending },
    ])
    mount(99)
    expect(await screen.findByText('1 支队伍待审核')).toBeVisible()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('测试比赛')
    expect(await screen.findByText('尚未添加题目')).toBeVisible()
    expect(screen.getByRole('heading', { name: '赛前检查' })).toBeVisible()
    expect(gameOperationsAdminApi.listNotices).not.toHaveBeenCalled()
    expect(gameOperationsAdminApi.listPhases).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: '处理报名' })).toHaveAttribute('href', '/admin/games/42/review?status=Pending')
    expect(awdpAdminApi.status).not.toHaveBeenCalled()
  })

  it('shows the active phase and retries a failed request without treating it as an empty list', async () => {
    vi.mocked(gameOperationsAdminApi.listParticipations).mockRejectedValueOnce(new Error('503'))
    vi.mocked(gameOperationsAdminApi.listPhases).mockResolvedValue([
      { id: 1, gameId: 42, name: '第一阶段', startTime: 100, endTime: 200, ctfEnabled: true },
    ])
    mount(100)
    expect(await screen.findByText('第一阶段')).toBeVisible()
    expect(await screen.findByRole('alert')).toHaveTextContent('报名信息读取失败')
    vi.mocked(gameOperationsAdminApi.listParticipations).mockResolvedValue([
      { id: 1, team: {}, registeredMembers: [], status: ParticipationStatus.Pending },
    ])
    fireEvent.click(screen.getByRole('button', { name: '刷新总览' }))
    expect(await screen.findByText('1 支队伍待审核')).toBeVisible()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('keeps the latest announcement and omits empty tasks and repeated navigation', async () => {
    vi.mocked(gameOperationsAdminApi.listNotices).mockResolvedValue([
      { id: 1, time: 101, type: NoticeType.Normal, values: ['上一条'] },
      { id: 2, time: 110, type: NoticeType.Normal, values: ['最新消息'] },
    ])
    mount(130, GameType.Mixed)
    expect(await screen.findByText('最新消息')).toBeVisible()
    expect(screen.queryByText('上一条')).toBeNull()
    expect(screen.queryByText('待处理')).toBeNull()
    expect(screen.queryByText('比赛内容')).toBeNull()
    expect(screen.getByText('剩余时间')).toBeVisible()
    expect(gameAdminApi.listChallenges).not.toHaveBeenCalled()
    expect(awdpAdminApi.status).not.toHaveBeenCalled()
  })

  it('shows AWDP rounds without fetching CTF content', async () => {
    mount(110, GameType.AWDP)
    expect(await screen.findByText('第 3 轮 · 修补阶段')).toBeVisible()
    expect(screen.getByRole('link', { name: '查看轮次' })).toHaveAttribute('href', '/admin/games/42/awdp-services?tab=runtime')
    expect(gameAdminApi.listChallenges).not.toHaveBeenCalled()
    expect(gameOperationsAdminApi.listPhases).not.toHaveBeenCalled()
  })

  it('switches to results at the end and skips unused reads', async () => {
    mount(200)
    expect(await screen.findByText('成绩与资料')).toBeVisible()
    expect(screen.queryByText('赛前检查')).toBeNull()
    expect(gameAdminApi.listChallenges).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: '查看资料' })).toHaveAttribute('href', '/admin/games/42/results')
    expect(gameOperationsAdminApi.listNotices).not.toHaveBeenCalled()
    expect(gameOperationsAdminApi.listPhases).not.toHaveBeenCalled()
  })
})
