import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { TheoryScoreboardItemModel } from '@Api'
import {
  DataState,
  DataTable,
  FilterBar,
  PageShell,
  PageHeader,
  SearchInput,
  SpecItem,
  SpecStrip,
  StatusPill,
  SurfaceCard,
} from '../../../shared'
import type { DataColumn } from '../../../shared/DataView'
import { useGameWorkspace } from '../workspace/GameWorkspaceShell'
import styles from './TheoryScoreboardPage.module.css'
import { useTheoryScoreboard } from './theoryPlayerApi'

function formatTime(value?: number | null) {
  if (!value) return '尚未提交'
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(value)
}

export function TheoryScoreboardPage() {
  const { gameId, game, revision } = useGameWorkspace()
  const ongoing = Date.now() >= (game.start ?? 0) && Date.now() < (game.end ?? 0)
  const { data: items, error, mutate } = useTheoryScoreboard(gameId, ongoing ? 30_000 : 0)
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''

  useEffect(() => {
    if (revision > 0) void mutate()
  }, [mutate, revision])

  function setQuery(value: string) {
    const next = new URLSearchParams(searchParams)
    if (value) next.set('q', value)
    else next.delete('q')
    setSearchParams(next, { replace: true, preventScrollReset: true })
  }

  const visibleItems = useMemo(() => {
    const keyword = (searchParams.get('q') ?? '').trim().toLocaleLowerCase('zh-CN')
    return [...(items ?? [])]
      .filter(
        (item) =>
          !keyword || `${item.teamName ?? ''} ${item.userName ?? ''}`.toLocaleLowerCase('zh-CN').includes(keyword)
      )
      .sort((left, right) => (left.rank ?? Number.MAX_SAFE_INTEGER) - (right.rank ?? Number.MAX_SAFE_INTEGER))
  }, [items, searchParams])

  const currentItem = useMemo(
    () => (items ?? []).find((item) => item.teamName && item.teamName === game.teamName),
    [game.teamName, items]
  )
  const maxScore = Math.max(0, ...(items ?? []).map((item) => item.maxScore ?? 0))
  const averageScore = items?.length
    ? Math.round((items.reduce((sum, item) => sum + (item.score ?? 0), 0) / items.length) * 10) / 10
    : 0

  const columns: DataColumn<TheoryScoreboardItemModel>[] = [
    {
      id: 'rank',
      header: '排名',
      width: 'compact',
      render: (item) => <span className={styles.number}>#{item.rank ?? '—'}</span>,
    },
    {
      id: 'team',
      header: '队伍',
      render: (item) => (
        <div className={styles.teamCell}>
          <strong>{item.teamName || '未命名队伍'}</strong>
          {currentItem === item && <StatusPill>我的队伍</StatusPill>}
        </div>
      ),
    },
    { id: 'user', header: '最高分成员', render: (item) => item.userName || '未公开' },
    {
      id: 'score',
      header: '成绩',
      render: (item) => (
        <span className={styles.number}>
          {item.score ?? 0} / {item.maxScore ?? maxScore}
        </span>
      ),
    },
    {
      id: 'time',
      header: '提交时间',
      render: (item) => <span className={styles.number}>{formatTime(item.submittedAt)}</span>,
    },
  ]

  return (
    <PageShell>
      <PageHeader
        title="理论榜单"
        description="理论考试独立计分，榜单取每支队伍成员的最高成绩。"
        actions={currentItem && <StatusPill>我的队伍 #{currentItem.rank ?? '—'}</StatusPill>}
      />
      {items && (
        <SpecStrip>
          <SpecItem label="已提交队伍" value={items.length} />
          <SpecItem label="试卷满分" value={maxScore} />
          <SpecItem label="平均分" value={averageScore} />
          <SpecItem label="我的分数" value={currentItem?.score ?? '—'} />
        </SpecStrip>
      )}
      <SurfaceCard className={styles.board}>
        <FilterBar>
          <SearchInput label="搜索理论榜单" placeholder="搜索队伍或最高分成员" value={query} onValueChange={setQuery} />
          <span aria-live="polite" className={styles.count}>
            {visibleItems.length} 条结果
          </span>
        </FilterBar>
        {error ? (
          <DataState description="比赛尚未发布理论试卷，或当前账户无权查看理论榜单。" title="理论榜单暂不可用" />
        ) : !items ? (
          <DataState loading title="理论榜单加载中" />
        ) : (
          <DataTable
            caption="队伍理论成绩"
            columns={columns}
            rows={visibleItems}
            rowKey={(item) => `${item.teamId}:${item.rank}`}
            rowClassName={(item) => (currentItem === item ? styles.current : undefined)}
            emptyTitle={items.length ? '没有符合条件的队伍' : '暂无理论成绩'}
            emptyDescription={items.length ? '调整搜索关键词后重试。' : '试卷尚无最终提交记录。'}
          />
        )}
      </SurfaceCard>
    </PageShell>
  )
}
