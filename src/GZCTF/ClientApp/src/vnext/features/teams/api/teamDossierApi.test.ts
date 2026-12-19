import { afterEach, expect, it, vi } from 'vitest'
import api, { type BasicGameInfoModel, type ScoreboardModel } from '@Api'
import { userProfileApi, type UserProfileOverview } from '../../profile/api/userProfileApi'
import { readTeamHistory, readTeamMembers } from './teamDossierApi'

afterEach(() => vi.restoreAllMocks())

it('跳过未开赛赛事、翻页，并在部分榜单不可见时保留其他战绩', async () => {
  const start = Date.now() - 10000
  const makeGame = (id: number): BasicGameInfoModel => ({ id, title: '第 ' + id + ' 场', start, end: start + 600000 })
  const games = Array.from({ length: 51 }, (_, i) => makeGame(i + 1))
  games[0].start = Date.now() + 100000
  const pages = vi.spyOn(api.game, 'gameGames').mockImplementation(
    async (query) =>
      ({
        data: { data: games.slice(query?.skip ?? 0, (query?.skip ?? 0) + 50) },
      }) as Awaited<ReturnType<typeof api.game.gameGames>>
  )
  const boards = vi.spyOn(api.game, 'gameScoreboard').mockImplementation(async (id) => {
    if (id === 6) throw new Error('积分榜暂未公开')
    const data = {
      items: id === 51 ? [{ id: 45, rank: 3, score: 200, solvedChallenges: [] }] : [],
      challenges: {},
      divisions: [],
    } as unknown as ScoreboardModel
    return { data } as Awaited<ReturnType<typeof api.game.gameScoreboard>>
  })
  const result = await readTeamHistory(45, new AbortController().signal)
  expect(pages.mock.calls.map(([q]) => q?.skip)).toEqual([0, 50])
  expect(boards.mock.calls.some(([id]) => id === 1)).toBe(false)
  expect(result.unavailable).toBe(1)
  expect(result.matches.map((m) => m.game.id)).toEqual([51])
})

it('区分零解题和无法读取的公开画像，并传递取消信号', async () => {
  const read = vi.spyOn(userProfileApi, 'overview').mockImplementation(async (id) => {
    if (id === 'hidden') throw new Error('不可见')
    return { metrics: { solved: 0 }, dimensions: [], trend: [] } as unknown as UserProfileOverview
  })
  const control = new AbortController()
  const result = await readTeamMembers(['visible', 'hidden'], control.signal)
  expect(read).toHaveBeenCalledWith('visible', '365d', control.signal)
  expect(result).toMatchObject({
    available: 1,
    unavailable: 1,
    members: { visible: { directions: [], solvedCount: 0 } },
  })
  expect(result.members.hidden).toBeUndefined()
  control.abort()
  await expect(readTeamMembers(['hidden'], control.signal)).rejects.toThrow()
})
