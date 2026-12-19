import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import type { UserProfileOverview } from '../profile/api/userProfileApi'
import { TeamDossierAnalytics } from './TeamDossierAnalytics'
import { TeamTicket } from './TeamTicket'
import { combineMemberOverviews, type TeamMatch } from './teamStatistics'

it('在雷达与年度曲线上以方向键查看真实读数，空赛绩链接到赛事中心', () => {
  const overview = {
    metrics: { solved: 5 },
    dimensions: [{ id: 'web', solved: 5, radarValue: 80 }],
    trend: [
      { date: '2025-09-01', delta: 2, cumulativeSolved: 2 },
      { date: '2025-10-01', delta: 3, cumulativeSolved: 5 },
    ],
  } as UserProfileOverview
  const data = { ...combineMemberOverviews(new Map([['first', overview]])), available: 1, unavailable: 0 }
  render(
    <MemoryRouter>
      <TeamDossierAnalytics
        members={[{ id: 'first', userName: '阿青' }]}
        analytics={{
          roster: { key: 'first', data },
          history: { key: '14', data: { matches: [], unavailable: 0 } },
          members: data.members,
          retry: vi.fn(),
        }}
      />
    </MemoryRouter>
  )
  const radar = screen.getByRole('img', { name: /团队能力雷达/ })
  expect(radar.querySelectorAll('line')).toHaveLength(8)
  expect(screen.getByText(/Web 安全 · 成员合计解出 5 题/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('combobox', { name: '对比成员' }))
  fireEvent.click(screen.getByRole('option', { name: '阿青' }))
  expect(screen.getByText('个人 80 · 全队最高 80')).toBeVisible()
  fireEvent.keyDown(radar, { key: 'ArrowRight' })
  expect(screen.getByText(/二进制利用 · 成员合计解出 0 题/)).toBeInTheDocument()
  const trend = screen.getByRole('img', { name: /成员累计解题趋势/ })
  const reading = screen.getByText('当月新增 3')
  fireEvent.keyDown(trend, { key: 'ArrowLeft' })
  expect(reading).toHaveTextContent('当月新增 2')
  expect(screen.getByRole('link', { name: /前往赛事中心报名首战/ })).toHaveAttribute('href', '/games')
})

it('切换赛事、月记赛事节点与大事记共用票根，进行中不颁发纹章', () => {
  const date = new Date(2026, 0, 6, 12).getTime()
  const match: TeamMatch = {
    game: { id: 8, title: '冬季赛', start: date, end: date + 3600000 },
    ended: true,
    score: 25,
    rank: 2,
    solved: 1,
    firsts: 1,
    division: '公开组',
    categories: [['Web', 1]],
    records: [
      {
        id: 1,
        flagId: 1,
        title: '记录',
        category: 'Web',
        time: date + 56000,
        userName: null,
        score: 25,
        first: true,
        part: undefined,
      },
    ],
  }
  const current = {
    ...match,
    game: { ...match.game, id: 9, title: '对抗赛', start: date + 86400000 },
    ended: false,
    records: [],
    firsts: 0,
    solved: 0,
  }
  const overview = {
    metrics: { solved: 5 },
    dimensions: [],
    trend: [{ date: '2026-01-06', delta: 5, cumulativeSolved: 5 }],
  } as unknown as UserProfileOverview
  const data = { ...combineMemberOverviews(new Map([['a', overview]])), available: 1, unavailable: 0 }
  const { container } = render(
    <MemoryRouter>
      <TeamDossierAnalytics
        analytics={{
          roster: { key: 'a', data },
          history: { key: '8', data: { matches: [current, match], unavailable: 0 } },
          members: data.members,
          retry: vi.fn(),
        }}
      />
    </MemoryRouter>
  )
  expect(container.querySelector('[data-podium-crest="2"]')).not.toBeNull()
  expect(screen.getByRole('link', { name: '积分榜' })).toHaveAttribute('href', '/games/8/scoreboard')
  expect(screen.queryByRole('list', { name: '解题记录' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '解题记录' }))
  expect(screen.getByRole('list', { name: '解题记录' })).toHaveTextContent('本队')
  fireEvent.click(screen.getByRole('combobox', { name: '切换赛事' }))
  fireEvent.click(screen.getByRole('option', { name: /对抗赛/ }))
  expect(screen.getByText('暂列第 2 名')).toBeVisible()
  expect(container.querySelector('[data-podium-crest]')).toBeNull()
  const chart = screen.getByRole('group', { name: /成员累计解题趋势/ })
  fireEvent.keyDown(chart, { key: 'ArrowLeft' })
  expect(chart).toHaveAccessibleName(/2026年1月6日 共 5 题/)
  fireEvent.keyDown(chart, { key: 'ArrowRight' })
  expect(chart).toHaveAccessibleName(/2026年1月 共 5 题/)
  fireEvent.keyDown(screen.getByRole('button', { name: /2026-01-06 · 冬季赛/ }), { key: 'Enter' })
  expect(screen.getByRole('article', { name: '冬季赛' })).toBeVisible()
  expect(screen.queryByRole('list', { name: '解题记录' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '对抗赛' }))
  expect(screen.getByRole('article', { name: '对抗赛' })).toBeVisible()
})

it('有头图与缺图时名次均只出现在标题下，全部一血留在解题记录中', () => {
  const match: TeamMatch = {
    game: { id: 20, title: '秋季赛', poster: '/autumn.png', start: 1000, end: 5000 },
    ended: true,
    rank: 1,
    score: 200,
    solved: 2,
    firsts: 2,
    division: '公开组',
    categories: [['Web', 2]],
    records: [1, 2].map((id) => ({
      id,
      flagId: id,
      time: 1000 + id,
      category: 'Web',
      title: '题目' + id,
      userName: '队员' + id,
      score: 100,
      first: true,
      part: undefined,
    })),
  }
  const ticket = (data: TeamMatch) => (
    <MemoryRouter>
      <TeamTicket match={data} />
    </MemoryRouter>
  )
  const { container, rerender } = render(ticket(match))
  const rank = screen.getByText('总排名第 1 名')
  expect(screen.getByRole('heading', { name: '秋季赛' }).nextElementSibling).toBe(rank)
  expect(screen.queryByText(/拿下/)).toBeNull()
  expect(screen.getByText('解出 2 题 · 2 次一血')).toBeVisible()
  expect(container.querySelector('[data-podium-crest]')).toBeNull()
  fireEvent.error(screen.getByAltText(''))
  expect(container.querySelector('[data-podium-crest="1"]')).not.toBeNull()
  expect(screen.getByText('总排名第 1 名')).toBe(rank)
  fireEvent.click(screen.getByRole('button', { name: '解题记录' }))
  const log = within(screen.getByRole('list', { name: '解题记录' }))
  expect(log.getAllByText('一血')).toHaveLength(2)
  rerender(ticket({ ...match, rank: 4, game: { ...match.game, poster: null } }))
  expect(screen.getByText('总排名第 4 名')).toBeVisible()
  expect(container.querySelector('[data-podium-crest]')).toBeNull()
})
