import api, { type BasicGameInfoModel } from '@Api'
import { fetchGameCatalog } from '../../games/gameCatalog'
import { userProfileApi, type UserProfileOverview } from '../../profile/api/userProfileApi'
import { combineMemberOverviews, teamMatch, type TeamMatch } from '../teamStatistics'

async function readAvailable<T>(items: readonly T[], read: (item: T) => Promise<void>, signal: AbortSignal) {
  let cursor = 0
  let unavailable = 0
  async function worker() {
    while (cursor < items.length) {
      signal.throwIfAborted()
      const item = items[cursor++]
      try {
        await read(item)
      } catch {
        signal.throwIfAborted()
        unavailable++
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, items.length) }, worker))
  return unavailable
}

export async function readTeamMembers(ids: string[], signal: AbortSignal) {
  const profiles = new Map<string, UserProfileOverview>()
  const unavailable = await readAvailable(
    ids,
    async (id) => {
      const overview = await userProfileApi.overview(id, '365d', signal)
      profiles.set(id, overview)
    },
    signal
  )
  return { ...combineMemberOverviews(profiles), available: profiles.size, unavailable }
}

export async function readTeamHistory(teamId: number, signal: AbortSignal) {
  const games = await fetchGameCatalog(signal)
  const started = games.filter((game) => game.start <= Date.now())
  const matches: TeamMatch[] = []
  const unavailable = await readAvailable(
    started,
    async (game: BasicGameInfoModel) => {
      const { data } = await api.game.gameScoreboard(game.id, { signal })
      const match = teamMatch(game, data, teamId)
      if (match) matches.push(match)
    },
    signal
  )
  matches.sort((a, b) => b.game.start - a.game.start || b.game.id - a.game.id)
  return { matches, unavailable }
}
