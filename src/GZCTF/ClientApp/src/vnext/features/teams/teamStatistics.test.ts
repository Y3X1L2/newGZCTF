import { describe, expect, it } from 'vitest'
import { SubmissionType, type ScoreboardModel } from '@Api'
import type { UserProfileOverview } from '../profile/api/userProfileApi'
import { combineMemberOverviews, monthlyFootprints, teamMatch, teamMoments, type TeamMatch } from './teamStatistics'

function overview(id: string, solved: number, radarValue: number, day: string): UserProfileOverview {
  return {
    metrics: { solved },
    dimensions: [{ id, solved, radarValue }],
    trend: [{ date: day, delta: solved, cumulativeSolved: solved }],
  } as UserProfileOverview
}
const game = { id: 8, title: '春季记录赛', start: 1000, end: 2000 }

describe('公开战力与赛绩', () => {
  it('按日期合并增量填平缺日，为每个方向独立取最高值并保留个人专长', () => {
    const a = overview('web', 4, 70, '2025-03-01')
    const b = overview('crypto', 6, 90, '2025-03-01')
    b.dimensions.push({ ...a.dimensions[0], solved: 2, radarValue: 25 })
    b.trend.push({ date: '2025-03-03', cumulativeSolved: 8, delta: 2 })
    b.metrics.solved = 8
    const result = combineMemberOverviews(
      new Map([
        ['a', a],
        ['b', b],
      ])
    )
    expect(result.dimensions).toHaveLength(8)
    expect(result.dimensions[0]).toMatchObject({ id: 'web', solved: 6, radarValue: 70 })
    expect(result.members.b).toEqual({
      directions: ['Crypto', 'Web'],
      solvedCount: 8,
      radar: [25, 0, 0, 90, 0, 0, 0, 0],
    })
    expect(result.trend.map((p) => [p.date, p.delta, p.cumulativeSolved])).toEqual([
      ['2025-03-01', 10, 10],
      ['2025-03-02', 0, 10],
      ['2025-03-03', 2, 12],
    ])
    expect(combineMemberOverviews(new Map()).trend).toEqual([])
  })
  it('按队伍 ID 匹配，按不同题目计数，优先使用榜单一血并保留普通题目', () => {
    const board = {
      items: [
        { id: 37, name: '同名队', rank: 7, solvedChallenges: [] },
        {
          id: 92,
          name: '同名队',
          score: 400,
          rank: 2,
          divisionId: 0,
          solvedCount: 5,
          solvedChallenges: [
            { id: 5, type: SubmissionType.Unaccepted },
            { id: 8, type: SubmissionType.Normal },
            { id: 8, type: SubmissionType.FirstBlood },
            { id: 9, type: SubmissionType.FirstBlood },
            { id: 10, type: SubmissionType.FirstBlood },
          ],
        },
      ],
      divisions: [{ id: 0, name: '公开组' }],
      challenges: {
        Web: [
          { id: 8, bloods: [{ id: 92 }] },
          { id: 9, bloods: [{ id: 37 }] },
        ],
        Crypto: [{ id: 10, bloods: [] }],
      },
    } as unknown as ScoreboardModel
    expect(teamMatch(game, board, 92)).toMatchObject({
      rank: 2,
      score: 400,
      division: '公开组',
      solved: 3,
      firsts: 2,
      categories: [
        ['Web', 2],
        ['Crypto', 1],
      ],
    })
    expect(teamMatch(game, board, 91)).toBeNull()
  })
})

it('分项保留实际署名和解出时间，重复计分项不重复统计，未集齐的题不算整题', () => {
  const first = { id: 5, flagId: 1, time: 1600, type: SubmissionType.FirstBlood, userName: '青蕨', score: 25 }
  const board = {
    items: [
      {
        id: 7,
        rank: 2,
        score: 50,
        solvedChallenges: [{ ...first, flagId: 2, time: 1700, type: SubmissionType.Normal }, first, first],
      },
    ],
    divisions: [],
    challenges: { Web: [{ id: 5, title: '网页', totalFlags: 3, bloods: [{ id: 7 }] }] },
  } as unknown as ScoreboardModel
  const result = teamMatch(game, board, 7)!
  expect(result).toMatchObject({
    solved: 0,
    firsts: 1,
    categories: [],
    records: [
      { part: '1/3', first: true, userName: '青蕨', time: 1600 },
      { part: '2/3', first: false, time: 1700 },
    ],
  })
  board.challenges.Web[0].totalFlags = 2
  expect(teamMatch(game, board, 7)).toMatchObject({ solved: 1, categories: [['Web', 1]] })
  const moments = teamMoments([result])
  expect(moments).toHaveLength(1)
  expect(moments[0].lines).toEqual(['总排名第 2 名 · 解出 0 题', '青蕨 拿下「网页」分项一血'])
})

it('按自然月累计成员解题，首尾残月、空月和同日多场参赛均独立保留', () => {
  const first = overview('web', 4, 70, '2025-12-30')
  first.trend.push(
    { date: '2025-12-31', delta: 3, cumulativeSolved: 7 },
    { date: '2026-02-04', delta: 1, cumulativeSolved: 8 }
  )
  const { trend } = combineMemberOverviews(new Map([['a', first]]))
  const matches = [8, 9].map(
    (id) => ({ game: { ...game, id, start: new Date(2025, 11, 30, 15).getTime() } }) as TeamMatch
  )
  const monthly = monthlyFootprints(trend, matches)
  expect(monthly.map((p) => [p.date, p.cumulativeSolved, p.game?.id])).toEqual([
    ['2025-12-30', 4, 8],
    ['2025-12-30', 4, 9],
    ['2025-12-31', 7, undefined],
    ['2026-01-31', 7, undefined],
    ['2026-02-04', 8, undefined],
  ])
  expect(monthly.filter((p) => !p.game).map((p) => p.delta)).toEqual([7, 0, 1])
  expect(monthlyFootprints([], matches)).toEqual([])
})
