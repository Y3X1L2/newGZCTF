import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { ScoreboardModel } from '@Api'
import {
  DataState,
  FilterBar,
  PageShell,
  PopoverSelect,
  SearchInput,
  SegmentedControl,
  segmentedItemClassName,
  SurfaceCard,
} from '../../../shared'
import { useGameScoreboard } from '../gamePlayerApi'
import { useGameWorkspace } from '../workspace/GameWorkspaceShell'
import { PodiumShowcase } from './PodiumShowcase'
import styles from './ScoreboardPage.module.css'
import { ScoreTrends } from './ScoreboardViews'
import { MatrixLegend, StandingsMatrix } from './StandingsMatrix'
import { TeamPursuit } from './TeamPursuit'
import { scoreSeries, teamLedger } from './scoreboardData'

export function ScoreboardPage() {
  const { gameId, game, revision, myTeamId } = useGameWorkspace()
  const ongoing = Date.now() >= (game.start ?? 0) && Date.now() < (game.end ?? 0)
  const { data: board, error, mutate } = useGameScoreboard(gameId, ongoing ? 30_000 : 0)
  useEffect(() => {
    if (revision > 0) void mutate()
  }, [mutate, revision])

  return (
    <PageShell className={styles.page}>
      <h1 className={styles.srOnly}>积分榜</h1>
      {error ? (
        <DataState description="积分榜尚未生成或当前账户无权查看。" title="积分榜加载失败" />
      ) : !board ? (
        <DataState loading title="积分榜加载中" />
      ) : (
        <ScoreboardReport board={board} start={game.start} myTeamId={myTeamId} ongoing={ongoing} />
      )}
    </PageShell>
  )
}

export function ScoreboardReport({
  board,
  start,
  myTeamId,
  ongoing,
}: {
  board: ScoreboardModel
  start?: number | null
  myTeamId?: number
  ongoing: boolean
}) {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const divisionId = Number(params.get('division')) || 0
  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: key === 'q', preventScrollReset: true })
  }
  const ranked = useMemo(
    () => [...board.items].sort((a, b) => (a.rank || Infinity) - (b.rank || Infinity) || b.score - a.score),
    [board.items]
  )
  const challenges = useMemo(() => Object.values(board.challenges ?? {}).flat(), [board.challenges])
  const series = useMemo(() => scoreSeries(ranked, board.timelines ?? []), [ranked, board.timelines])
  const divisions = board.divisions ?? []
  const mine = ranked.find((team) => team.id === myTeamId)
  const ledgers = useMemo(() => {
    const byId = new Map(challenges.map((challenge) => [challenge.id, challenge]))
    return new Map(ranked.map((team) => [team.id, teamLedger(team, byId)]))
  }, [challenges, ranked])
  const scoped = useMemo(
    () =>
      divisionId
        ? ranked
            .filter((team) => team.divisionId === divisionId)
            .sort((a, b) => (a.divisionRank || Infinity) - (b.divisionRank || Infinity))
        : ranked,
    [divisionId, ranked]
  )
  const keyword = query.trim().toLocaleLowerCase('zh-CN')
  const visible = scoped.filter(
    (team) => !keyword || `${team.name} ${team.bio ?? ''}`.toLocaleLowerCase('zh-CN').includes(keyword)
  )
  const divisionOptions = [
    { label: '全部赛区', value: '' },
    ...divisions.map((d) => ({ label: d.name, value: String(d.id) })),
  ]
  const divisionValue = divisionId ? String(divisionId) : ''
  return (
    <>
      <PodiumShowcase ranked={ranked} ledgers={ledgers} />
      {mine && <TeamPursuit mine={mine} ranked={ranked} />}
      <ScoreTrends
        series={series}
        myTeamId={myTeamId}
        start={start}
        ongoing={ongoing}
        lastUpdate={board.updateTimeUtc}
      />
      <SurfaceCard aria-label="积分排名" className={styles.matrix}>
        <FilterBar>
          <div className={styles.matrixHeading}>
            <h2 className={styles.title}>积分排名</h2>
            <MatrixLegend />
          </div>
          <div className={styles.controls}>
            <SearchInput
              label="搜索战队"
              placeholder="搜索战队"
              value={query}
              size="sm"
              className={styles.search}
              onValueChange={(value) => updateFilter('q', value)}
            />
            {divisions.length > 2 ? (
              <PopoverSelect
                label="按赛区筛选"
                value={divisionValue}
                options={divisionOptions}
                onChange={(value) => updateFilter('division', value)}
              />
            ) : divisions.length > 0 || divisionId ? (
              <SegmentedControl activeKey={divisionValue} aria-label="按赛区筛选" role="group" size="sm">
                {divisionOptions.map(({ value, label }) => (
                  <button
                    type="button"
                    key={value}
                    className={segmentedItemClassName}
                    aria-pressed={value === divisionValue}
                    onClick={() => updateFilter('division', value)}
                  >
                    {label}
                  </button>
                ))}
              </SegmentedControl>
            ) : null}
          </div>
        </FilterBar>
        {visible.length ? (
          <StandingsMatrix
            items={visible}
            divisions={divisions}
            divisionId={divisionId}
            challenges={challenges}
            myTeamId={myTeamId}
            ledgers={ledgers}
          />
        ) : (
          <DataState
            spot="scan-sheet"
            title={ranked.length ? '没有符合条件的战队' : '尚无排名记录'}
            description={ranked.length ? '调整战队关键词或赛区后重试。' : '队伍成绩公布后会在这里显示。'}
          />
        )}
      </SurfaceCard>
    </>
  )
}
