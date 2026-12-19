import { SubmissionType, type BasicGameInfoModel, type ScoreboardModel } from '@Api'
import { localDateKey } from '../../shared/dates'
import { gameListStatus } from '../games/gameCatalog'
import { acceptedFlags } from '../games/scoreboard/scoreboardData'
import type { UserProfileOverview, UserProfileTrendPoint } from '../profile/api/userProfileApi'
import { skillDimensionRegistry } from '../profile/skillDimensionRegistry'

export interface MemberSpecialties {
  directions: string[]
  solvedCount?: number
  radar: number[]
}

export function combineMemberOverviews(profiles: ReadonlyMap<string, UserProfileOverview>) {
  const members: Record<string, MemberSpecialties> = {}
  const days = new Map<string, number>()
  const dimensions = skillDimensionRegistry.map(({ id, shortLabel, description }) => ({
    id,
    label: shortLabel,
    description,
    solved: 0,
    radarValue: 0,
  }))
  const axes = new Map(dimensions.map((axis) => [axis.id, axis]))

  for (const [id, overview] of profiles) {
    const strongest = [...overview.dimensions]
      .filter((dimension) => dimension.solved > 0 && axes.has(dimension.id))
      .sort((a, b) => b.solved - a.solved)
    const radar = new Map(overview.dimensions.map((d) => [d.id, Math.max(0, Math.min(100, d.radarValue))]))
    members[id] = {
      directions: strongest.slice(0, 2).map((dimension) => axes.get(dimension.id)!.label),
      solvedCount: overview.metrics.solved,
      radar: dimensions.map((axis) => radar.get(axis.id) ?? 0),
    }
    for (const dimension of overview.dimensions) {
      const axis = axes.get(dimension.id)
      if (axis) {
        axis.radarValue = Math.max(axis.radarValue, radar.get(dimension.id) ?? 0)
        axis.solved += dimension.solved
      }
    }
    for (const point of overview.trend) {
      days.set(point.date, (days.get(point.date) ?? 0) + point.delta)
    }
  }

  const dates = [...days.keys()].sort()
  const trend: UserProfileTrendPoint[] = []
  if (dates.length) {
    let cumulativeSolved = 0
    // Fill gaps so a week without activity takes exactly as much space as a busy week.
    const end = Date.parse(dates[dates.length - 1])
    for (let tick = Date.parse(dates[0]); tick <= end; tick += 86400000) {
      const date = new Date(tick).toISOString().slice(0, 10)
      const delta = days.get(date) ?? 0
      cumulativeSolved += delta
      trend.push({ date, cumulativeSolved, delta })
    }
  }
  return { members, dimensions, trend }
}

export function teamMatch(game: BasicGameInfoModel, board: ScoreboardModel, teamId: number) {
  const item = board.items.find((entry) => entry.id === teamId)
  if (!item) return null
  const challenges = new Map(
    Object.entries(board.challenges).flatMap(([category, list]) =>
      list.map((challenge) => [challenge.id, { category, challenge }] as const)
    )
  )
  // 一题可有多个计分项。逐项记录贡献，集齐后才计入团队解题数。
  const progress = new Map<number, Set<number>>()
  const categories = new Map<string, number>()
  const records = []
  let solved = 0
  for (const entry of acceptedFlags(item).sort((a, b) => a.time - b.time)) {
    const { id, flagId, time, userName, score, type } = entry
    const meta = challenges.get(id)
    const flags = progress.get(id) ?? new Set<number>()
    if (flags.has(flagId)) continue
    flags.add(flagId)
    progress.set(id, flags)
    const goal = Math.max(1, meta?.challenge.totalFlags || 1)
    const leader = goal === 1 ? meta?.challenge.bloods?.[0]?.id : undefined
    records.push({
      id,
      flagId,
      time,
      userName,
      score,
      title: meta?.challenge.title || '题目 #' + id,
      category: meta?.category,
      part: goal > 1 ? flags.size + '/' + goal : undefined,
      first: leader != null ? leader === teamId : type === SubmissionType.FirstBlood,
    })
    if (flags.size !== goal) continue
    solved++
    if (meta) categories.set(meta.category, (categories.get(meta.category) ?? 0) + 1)
  }
  return {
    game,
    rank: item.rank,
    score: item.score,
    division: board.divisions.find(({ id }) => id === item.divisionId)?.name,
    ended: gameListStatus(game) === 'ended',
    records,
    solved,
    firsts: records.filter((record) => record.first).length,
    categories: [...categories].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
  }
}

export type TeamMatch = NonNullable<ReturnType<typeof teamMatch>>

export function firstBloodText(record: TeamMatch['records'][number]) {
  return (record.userName || '本队') + ' 拿下「' + record.title + '」' + (record.part ? '分项' : '') + '一血'
}

// 同一场比赛按本地日期合并，跨日的一血保留实际取得日期。
export function teamMoments(matches: TeamMatch[]) {
  return matches
    .flatMap(({ game, rank, ended, records, solved }) => {
      const days = new Map<string, string[]>()
      const result = ended
        ? [rank > 0 && '总排名第 ' + rank + ' 名', '解出 ' + solved + ' 题'].filter(Boolean).join(' · ')
        : '参赛'
      days.set(localDateKey(new Date(ended ? game.end : game.start)), [result])
      for (const record of records) {
        if (!record.first || !(record.time > 0)) continue
        const date = localDateKey(new Date(record.time))
        const lines = days.get(date) ?? []
        lines.push(firstBloodText(record))
        days.set(date, lines)
      }
      return Array.from(days, ([date, lines]) => ({
        gameId: game.id,
        name: game.title || '赛事 #' + game.id,
        date,
        lines,
      }))
    })
    .sort((a, b) => b.date.localeCompare(a.date))
}

// 月末取累计值，首尾只统计接口覆盖的日期。比赛是当天的快照，不再计入月增量。
export function monthlyFootprints(trend: UserProfileTrendPoint[], matches: TeamMatch[]) {
  const gamesByDate = new Map<string, TeamMatch['game'][]>()
  for (const { game } of matches) {
    const date = localDateKey(new Date(game.start))
    const games = gamesByDate.get(date) ?? []
    games.push(game)
    gamesByDate.set(date, games)
  }
  const points: (UserProfileTrendPoint & { game?: TeamMatch['game'] })[] = []
  let delta = 0
  for (const [index, point] of trend.entries()) {
    delta += point.delta
    for (const game of gamesByDate.get(point.date) ?? []) points.push({ ...point, game })
    if (point.date.slice(0, 7) === trend[index + 1]?.date.slice(0, 7)) continue
    points.push({ ...point, delta })
    delta = 0
  }
  return points
}
