import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ParticipationStatus } from '@Api'
import { GameAdmissionTicket } from './GameAdmissionTicket'
import { gameListStatus, type GameListStatus } from './gameCatalog'

function showTicket(state: ParticipationStatus, status: GameListStatus = 'ongoing', userId = 'reader') {
  const onJoin = vi.fn()
  const onLeave = vi.fn()
  const view = render(
    <MemoryRouter initialEntries={['/games/9']}>
      <Routes>
        <Route
          path="/games/9"
          element={
            <GameAdmissionTicket
              game={{ status: state, title: '演示赛', teamName: '墨线工作台' }}
              id={9}
              user={userId ? { userId } : undefined}
              status={status}
              onJoin={onJoin}
              onLeave={onLeave}
              submitting={false}
            />
          }
        />
        <Route path="/games/9/challenges" element={<h1>比赛工作区</h1>} />
      </Routes>
    </MemoryRouter>
  )
  return { ...view, onJoin, onLeave }
}

describe('赛事凭证', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    Reflect.deleteProperty(document, 'startViewTransition')
  })

  it('访客不会从缓存的参赛信息获得入场券', () => {
    showTicket(ParticipationStatus.Accepted, 'ongoing', '')
    expect(screen.getByRole('link', { name: '登录后报名' })).toHaveAttribute('href', '/account/login?returnUrl=/games/9')
    expect(screen.queryByText('墨线工作台')).toBeNull()
    expect(screen.queryByText('入场券')).toBeNull()
  })

  it.each([
    [ParticipationStatus.Unsubmitted, '报名参赛'],
    [ParticipationStatus.Rejected, '重新报名'],
    [ParticipationStatus.Pending, '撤回报名'],
  ] as const)('按 %s 状态提供报名操作', (state, label) => {
    const { onJoin, onLeave } = showTicket(state)
    fireEvent.click(screen.getByRole('button', { name: label }))
    expect(state === ParticipationStatus.Pending ? onLeave : onJoin).toHaveBeenCalledOnce()
    expect(screen.queryByText('入场券')).toBeNull()
  })

  it('暂停时不开放比赛入口，积分榜仍然独立可用', () => {
    showTicket(ParticipationStatus.Suspended)
    expect(screen.queryByRole('link', { name: /进入/ })).toBeNull()
    expect(screen.getByRole('link', { name: '积分榜' })).toHaveAttribute('href', '/games/9/scoreboard')
  })

  it('开赛前显示已通过的入场券，开赛后才能入场', () => {
    showTicket(ParticipationStatus.Accepted, 'upcoming', 'early')
    expect(screen.getByRole('heading', { name: '入场券' })).toBeVisible()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('站内返回按账户记忆出票，浏览器不支持动画时仍能正常进入比赛', async () => {
    const first = showTicket(ParticipationStatus.Accepted)
    expect(first.container.querySelector('[data-printing]')).toBeTruthy()
    first.unmount()
    const second = showTicket(ParticipationStatus.Accepted)
    expect(second.container.querySelector('[data-printing]')).toBeNull()
    fireEvent.click(screen.getByRole('link', { name: '进入 CTF 题目' }))
    expect(await screen.findByText('比赛工作区')).toBeVisible()
    second.unmount()
    const other = showTicket(ParticipationStatus.Accepted, 'ongoing', 'other')
    expect(other.container.querySelector('[data-printing]')).toBeTruthy()
  })

  it('首次进场时按条码位置打孔，清理动效后重复进场直接导航', async () => {
    const start = vi.fn((update: () => Promise<void>) => {
      const ready = Promise.resolve().then(update)
      return { ready, finished: ready }
    })
    Object.defineProperty(document, 'startViewTransition', { configurable: true, value: start })
    const first = showTicket(ParticipationStatus.Accepted, 'ongoing', 'player')
    const link = screen.getByRole('link', { name: '进入 CTF 题目' })
    const bars = screen.getByLabelText('赛事编号 9').firstElementChild!
    vi.spyOn(bars, 'getBoundingClientRect').mockReturnValue(new DOMRect(120, 240, 82, 20))
    fireEvent.click(link)
    expect(document.documentElement.style.getPropertyValue('--yn-punch-center')).toBe('161px 250px')
    fireEvent.click(link)
    expect(await screen.findByText('比赛工作区')).toBeVisible()
    expect(document.documentElement.style.getPropertyValue('--yn-punch-center')).toBe('')
    first.unmount()
    showTicket(ParticipationStatus.Accepted, 'ongoing', 'player')
    fireEvent.click(screen.getByRole('link', { name: '进入 CTF 题目' }))
    expect(await screen.findByText('比赛工作区')).toBeVisible()
    expect(start).toHaveBeenCalledOnce()
  })

  it('浏览器无法启动检票转场时仍能进场', async () => {
    const start = vi.fn(() => { throw new Error('无法启动转场') })
    Object.defineProperty(document, 'startViewTransition', { configurable: true, value: start })
    showTicket(ParticipationStatus.Accepted, 'ongoing', 'fallback')
    fireEvent.click(screen.getByRole('link', { name: '进入 CTF 题目' }))
    expect(start).toHaveBeenCalledOnce()
    expect(await screen.findByText('比赛工作区')).toBeVisible()
    expect(document.documentElement.style.getPropertyValue('--yn-punch-radius')).toBe('')
  })

  it('赛后进入回顾，不再出票和检票', () => {
    const { container } = showTicket(ParticipationStatus.Accepted, 'ended')
    expect(screen.getByText('赛后回顾')).toBeVisible()
    expect(container.querySelector('[data-issued]')).toBeNull()
    expect(screen.getByRole('link', { name: '查看 CTF 题目' })).toHaveAttribute('href', '/games/9/challenges')
  })

  it('目录与详情使用同一组开赛、结束时间边界', () => {
    const range = { start: 10, end: 20 }
    expect(gameListStatus(range, 9)).toBe('upcoming')
    expect(gameListStatus(range, 10)).toBe('ongoing')
    expect(gameListStatus(range, 20)).toBe('ended')
  })
})
