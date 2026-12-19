import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { GameType, NoticeType } from '@Api'
import { ChallengeUpdates } from '../challenges/ChallengeUpdates'
import { GameWorkspaceBar, type ConnectionState } from './GameWorkspaceBar'

const game = { title: '冬季公开赛', gameType: GameType.Mixed, start: Date.now() - 10000, end: Date.now() + 60_000 }

const team = { name: '墨线工作台', standing: { rank: 4, score: 274 } }

function bar(connection: ConnectionState, joined = true) {
  return (
    <MemoryRouter initialEntries={['/games/1/scoreboard']}>
      <GameWorkspaceBar game={game} id={1} connection={connection} team={joined ? team : undefined} />
    </MemoryRouter>
  )
}

describe('比赛上下文条', () => {
  it('在同一个顶栏包含赛事返回、当前模块和计时，连接正常时不打扰阅读', () => {
    render(bar('connected'))
    const header = within(screen.getByRole('banner', { name: '比赛工作区' }))
    expect(header.getByRole('link', { name: '返回赛事详情，冬季公开赛' })).toHaveAttribute('href', '/games/1')
    expect(header.getByRole('navigation', { name: '比赛模块' })).toContainElement(
      header.getByRole('link', { name: '积分榜', current: 'page' })
    )
    expect(header.getByText('墨线工作台')).toBeVisible()
    expect(header.getByText(/#4 · 274 分/)).toBeVisible()
    expect(header.getByRole('timer')).toHaveAccessibleName(/距离结束/)
    expect(header.queryByRole('status')).toBeNull()
  })

  it('仅在重连期间提示，未参赛访客不展示本队信息', () => {
    const view = render(bar('connecting', false))
    expect(screen.queryByText('墨线工作台')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
    view.rerender(bar('reconnecting'))
    expect(screen.getByRole('status')).toHaveTextContent('重连中')
    view.rerender(bar('offline'))
    expect(screen.queryByRole('status')).toBeNull()
    view.rerender(bar('connected'))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('比赛结束且本队尚未排名时，只显示已有的得分和导航', () => {
    render(
      <MemoryRouter initialEntries={['/games/1/challenges']}>
        <GameWorkspaceBar
          connection="connected"
          game={{ ...game, end: Date.now() - 1000 }}
          id={1}
          team={{ name: '纸面研究社', standing: { rank: 0, score: 0 } }}
        />
      </MemoryRouter>
    )
    const header = within(screen.getByRole('banner', { name: '比赛工作区' }))
    expect(header.getByText('纸面研究社')).toBeVisible()
    expect(header.getByText(/0 分/)).toBeVisible()
    expect(header.queryByText(/#0/)).toBeNull()
    expect(header.queryByRole('timer')).toBeNull()
    expect(header.getByRole('link', { name: '题目', current: 'page' })).toBeVisible()
  })

  it('赛况通知与本场提交记录从上下文栏统一打开', () => {
    render(
      <MemoryRouter>
        <GameWorkspaceBar
          connection="connected"
          game={game}
          id={1}
          updates={
            <ChallengeUpdates
              notices={[{ id: 1, time: 1000, type: NoticeType.NewHint, values: ['核对记录'] }]}
              submissions={[
                {
                  key: 'preview',
                  challengeId: 2,
                  challengeTitle: '纸面校准',
                  answerPreview: '示例输入',
                  result: 'Error',
                  time: 2000,
                },
              ]}
            />
          }
        />
      </MemoryRouter>
    )
    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: '赛况通知' }))
    const drawer = within(screen.getByRole('dialog', { name: '赛况通知' }))
    expect(drawer.getByText('新提示已发布：核对记录')).toBeVisible()
    expect(drawer.getByText('纸面校准')).toBeVisible()
    expect(drawer.getByText('失败')).toBeVisible()
  })
})
