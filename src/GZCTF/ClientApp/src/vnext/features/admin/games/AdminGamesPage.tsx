import { Archive, CalendarDays, ChevronRight, CirclePlay, Clock, Plus, Upload } from 'lucide-react'
import { useState } from 'react'
import { GameType } from '@Api'
import {
  ActionButton, DataState, DataTable, FilterBar, PageShell, PopoverSelect,
  SearchInput, ToolbarGroup, type DataColumn,
} from '../../../shared'
import { errorMessage } from '../../../shared/errors'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { AdminListState, AdminPageHeader } from '../shared/AdminWorkbench'
import layout from '../shared/AdminWorkbench.module.css'
import { TableIdentity } from '../shared/TableIdentity'
import { useAdminListNavigation } from '../shared/useAdminListNavigation'
import { patchQuery, useAdminLocalPage, useAdminQueryState } from '../shared/useAdminQueryState'
import { AdminSection } from '../shell/AdminSection'
import { GameCreateDialog } from './GameCreateDialog'
import { GameImportDialog } from './GameImportDialog'
import { GameStatus } from './GameStatus'
import { formatGameSchedule, gameLifecycleMeta, gameTypeLabel, gameTypeOptions } from './gamePresentation'
import { useAdminGames } from './useAdminGames'
import styles from './AdminGamesPage.module.css'

const PAGE_SIZE = 30
type GameRow = NonNullable<ReturnType<typeof useAdminGames>['data']>[number]
const views = [
  { status: '', label: '全部赛事', icon: CalendarDays },
  { status: 'running', label: gameLifecycleMeta('running').label, icon: CirclePlay },
  { status: 'scheduled', label: gameLifecycleMeta('scheduled').label, icon: Clock },
  { status: 'ended', label: gameLifecycleMeta('ended').label, icon: Archive },
] as const

function GameTime({ game, compact }: { game: GameRow; compact?: boolean }) {
  const { start, end } = formatGameSchedule(game, compact)
  return (
    <span className={styles.time}>
      <time>{start}</time><time className={styles.end}>至 {end}</time>
    </span>
  )
}

const columns: DataColumn<GameRow>[] = [
  {
    id: 'game', header: '比赛', cellClassName: layout.primaryColumn,
    render: game => (
      <>
        <TableIdentity
          title={game.title}
          detail={<>#{game.id} · {game.hidden ? '隐藏' : '公开'}<span className={styles.mobileType}> · {gameTypeLabel(game.gameType)}</span></>}
        />
        <span className={styles.mobileTime}><GameTime game={game} compact /></span>
      </>
    ),
  },
  { id: 'type', header: '赛制', visibility: 'tablet', render: game => gameTypeLabel(game.gameType) },
  { id: 'time', header: '比赛时间', visibility: 'desktop', render: game => <GameTime game={game} /> },
  { id: 'status', header: '状态', render: game => <GameStatus status={game.status} /> },
  { id: 'open', header: null, width: 'compact', render: () => <ChevronRight aria-hidden size={16} /> },
]

export function AdminGamesPage() {
  useVNextPageTitle('赛事管理')
  const queryState = useAdminQueryState(PAGE_SIZE)
  const list = useAdminListNavigation('games', queryState.getSearch)
  const { params, update, setPage } = queryState
  const [dialog, setDialog] = useState<'create' | 'import' | null>(null)
  const request = useAdminGames()
  const games = request.data
  const query = params.get('q') ?? ''
  const type = params.get('type')
  const current = views.find(view => view.status === params.get('status')) ?? views[0]
  const visibility = params.get('visibility')
  const keyword = query.trim().toLocaleLowerCase('zh-CN')
  const buckets: Record<typeof views[number]['status'], GameRow[]> = { '': [], running: [], scheduled: [], ended: [] }
  for (const game of games ?? []) {
    if (type && (game.gameType ?? GameType.Jeopardy) !== type) continue
    if (visibility && (game.hidden ? 'hidden' : 'public') !== visibility) continue
    if (keyword && !`${game.title} ${game.summary ?? ''} #${game.id}`.toLocaleLowerCase('zh-CN').includes(keyword)) continue
    buckets[''].push(game)
    buckets[game.status].push(game)
  }
  const { page, pageCount, rows } = useAdminLocalPage(games && buckets[current.status], queryState, PAGE_SIZE)
  const items = views.map(view => {
    const next = patchQuery(params, { status: view.status }).toString()
    return {
      label: view.label,
      icon: view.icon,
      route: '/admin/games' + (next ? '?' + next : ''),
      current: current === view,
      count: games && buckets[view.status].length,
      countKind: 'total' as const,
    }
  })

  const openGame = (id: number) => list.open(`/admin/games/${id}/overview`, id)
  const openNewGame = (id: number) => {
    setDialog(null)
    void request.mutate(undefined, { revalidate: false })
    openGame(id)
  }

  return (
    <AdminSection title="赛事目录" mobileLabel={current.label} groups={[{ items }]}>
      <PageShell>
        <AdminPageHeader title="赛事管理" actions={
          <ToolbarGroup>
            <ActionButton icon={<Upload aria-hidden size={16} />} onClick={() => setDialog('import')}>导入比赛</ActionButton>
            <ActionButton icon={<Plus aria-hidden size={16} />} onClick={() => setDialog('create')} tone="primary">新建比赛</ActionButton>
          </ToolbarGroup>
        } />
        <FilterBar layout="search">
          <SearchInput
            shape="rounded" label="搜索比赛" onValueChange={q => update({ q }, { replace: true })}
            placeholder="搜索名称、摘要或编号" value={query}
          />
          <PopoverSelect
            label="筛选赛制" shape="rounded" value={type ?? ''} onChange={type => update({ type })}
            options={[{ value: '', label: '全部赛制' }, ...gameTypeOptions]}
          />
          <PopoverSelect
            label="筛选可见性" shape="rounded" value={visibility ?? ''} onChange={visibility => update({ visibility })}
            options={[{ value: '', label: '不限可见性' }, { value: 'public', label: '公开' }, { value: 'hidden', label: '隐藏' }]}
          />
        </FilterBar>
        <AdminListState
          name="赛事" request={request} errorDescription={request.error && errorMessage(request.error, '请稍后重试。')}
          pagination={{ page, pageCount, onPageChange: setPage }}
        >
          {rows.length ? (
            <DataTable
              caption="赛事管理列表" columns={columns} rows={rows} rowKey={game => game.id}
              rowRef={game => list.rowRef(game.id)}
              onRowClick={game => openGame(game.id)}
            />
          ) : games?.length ? (
            <DataState
              title="没有匹配的比赛" description="请调整关键词或筛选条件。"
              action={<ActionButton onClick={() => update({ q: null, type: null, status: null, visibility: null })}>清空筛选</ActionButton>}
            />
          ) : (
            <DataState title="暂无比赛" description="可以新建比赛或导入已有比赛。" />
          )}
        </AdminListState>
        <GameCreateDialog onClose={() => setDialog(null)} onCreated={openNewGame} open={dialog === 'create'} />
        <GameImportDialog onClose={() => setDialog(null)} onImported={openNewGame} open={dialog === 'import'} />
      </PageShell>
    </AdminSection>
  )
}
