import { Pencil, Plus, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router'
import { ChallengeCategory, ChallengeInfoModel, ChallengeType } from '@Api'
import { hasGameSection } from '../gameSections'
import { FilterBar, IconButton, ActionButton, DataState, InlineFeedback, PageShell, VNextConfirmDialog, PopoverSelect, SearchInput } from '../../../../shared'
import { TableIdentity } from '../../shared/TableIdentity'
import { errorMessage } from '../../../../shared/errors'
import { useVNextPageTitle } from '../../../../shared/useVNextPageTitle'
import { gameAdminApi } from '../../api'
import {
  AdminDataColumn,
  AdminPageHeader,
  DataTable,
  PaginationBar,
  StatusBadge,
} from '../../shared/AdminWorkbench'
import { formatAdminDate } from '../../shared/adminFormat'
import { useAdminListNavigation } from '../../shared/useAdminListNavigation'
import { useAdminLocalPage, useAdminQueryState } from '../../shared/useAdminQueryState'
import { GameReadError } from '../GameReadError'
import type { GameAdminOutletContext } from '../GameAdminShell'
import { challengeCategoryLabel, challengeCategoryOptions, challengeTypeOptions, challengeEnvironmentLabel, challengeTypeLabel } from '../../questions/challengeOptions'
import { useAdminGameChallenges } from '../useAdminGames'
import { ChallengeCreateDialog } from './ChallengeCreateDialog'
import styles from './AdminGameChallengesPage.module.css'

const PAGE_SIZE = 30

function challengeSearchText(challenge: ChallengeInfoModel) {
  return `${challenge.title} ${challenge.id ?? ''} ${challenge.category ?? ''} ${challenge.type ?? ''}`.toLocaleLowerCase('zh-CN')
}

export function AdminGameChallengesPage() {
  const { game } = useOutletContext<GameAdminOutletContext>()
  const gameId = game.id as number
  const queryState = useAdminQueryState(PAGE_SIZE)
  const list = useAdminListNavigation('challenges', queryState.getSearch)
  const openChallenge = (id?: number) => {
    if (id) list.open(`/admin/games/${gameId}/challenges/${id}`, id)
  }
  const [createOpen, setCreateOpen] = useState(false)
  const [flushOpen, setFlushOpen] = useState(false)
  const [pendingIds, setPendingIds] = useState<Set<number>>(() => new Set())
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  const ctf = hasGameSection(game.gameType, 'challenges')
  const challengesRequest = useAdminGameChallenges(ctf ? gameId : 0)
  const category = queryState.params.get('category') as ChallengeCategory | null
  const type = queryState.params.get('type') as ChallengeType | null
  const enabled = queryState.params.get('enabled')

  useVNextPageTitle(`${game.title} · CTF 题目`)

  const filtered = useMemo(() => {
    const keyword = (queryState.params.get('q') ?? '').trim().toLocaleLowerCase('zh-CN')
    return challengesRequest.challenges?.filter((challenge) =>
      (!keyword || challengeSearchText(challenge).includes(keyword)) &&
      (!category || challenge.category === category) &&
      (!type || challenge.type === type) &&
      (!enabled || challenge.isEnabled === (enabled === 'true'))
    )
  }, [category, challengesRequest.challenges, enabled, queryState.params, type])
  const { page, pageCount, rows } = useAdminLocalPage(filtered, queryState, PAGE_SIZE)

  const toggle = async (challenge: ChallengeInfoModel) => {
    if (!challenge.id || pendingIds.has(challenge.id)) return
    setPendingIds((current) => new Set(current).add(challenge.id as number))
    setFeedback(null)
    try {
      await gameAdminApi.updateChallenge(gameId, challenge.id, { isEnabled: !challenge.isEnabled })
      await challengesRequest.mutate()
      setFeedback({ tone: 'success', message: `${challenge.title} 已${challenge.isEnabled ? '停用' : '启用'}。` })
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '题目状态更新失败。') })
    } finally {
      setPendingIds((current) => {
        const next = new Set(current)
        next.delete(challenge.id as number)
        return next
      })
    }
  }

  const flush = async () => {
    setFeedback(null)
    try {
      await gameAdminApi.flushScoreboard(gameId)
      setFeedback({ tone: 'success', message: '积分榜缓存已刷新。' })
      return true
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '积分榜缓存刷新失败。') })
      return false
    }
  }

  const columns: AdminDataColumn<ChallengeInfoModel>[] = [
    {
      id: 'challenge',
      header: '题目',
      width: 'wide',
      render: (challenge) => <TableIdentity title={challenge.title}
        detail={`#${challenge.id ?? '—'} · ${challengeCategoryLabel(challenge.category)}`} />,
    },
    { id: 'type', header: '类型', width: 'medium', visibility: 'tablet', render: (challenge) => challengeTypeLabel(challenge.type) },
    { id: 'environment', header: '环境', width: 'medium', visibility: 'desktop', render: (challenge) => challengeEnvironmentLabel(challenge.environment) },
    { id: 'score', header: '当前分值', width: 'compact', visibility: 'tablet', render: (challenge) => <span className={styles.mono}>{challenge.score ?? challenge.originalScore ?? '—'}</span> },
    { id: 'deadline', header: '截止时间', width: 'medium', visibility: 'wide', render: (challenge) => formatAdminDate(challenge.deadlineUtc, false) },
    {
      id: 'status',
      header: '状态',
      width: 'compact',
      render: (challenge) => (
        <ActionButton tone="ghost" size="sm" aria-pressed={Boolean(challenge.isEnabled)} disabled={!challenge.id || pendingIds.has(challenge.id)} onClick={() => void toggle(challenge)} type="button">
          <StatusBadge pulse={Boolean(challenge.id && pendingIds.has(challenge.id))} tone={challenge.isEnabled ? 'success' : 'neutral'}>{challenge.isEnabled ? '已启用' : '未启用'}</StatusBadge>
        </ActionButton>
      ),
    },
    {
      id: 'action',
      header: '操作',
      width: 'compact',
      align: 'right',
      render: (challenge) => <IconButton label={`编辑 ${challenge.title}`} size="sm" shape="rounded" tone="ghost" onClick={() => openChallenge(challenge.id)}><Pencil size={16} /></IconButton>,
    },
  ]

  if (!ctf) {
    return <DataState description="当前赛制不使用 CTF 题目管理。" title="CTF 题目不可用" />
  }

  if (challengesRequest.error) {
    return <GameReadError title="题目管理" error={challengesRequest.error} retry={() => challengesRequest.mutate()} />
  }

  return (
    <PageShell>
      <AdminPageHeader
        actions={
          <>
            <ActionButton icon={<Plus size={16} />} onClick={() => setCreateOpen(true)} tone="primary" type="button">新建题目</ActionButton>
            <ActionButton icon={<RefreshCw size={16} />} onClick={() => setFlushOpen(true)} type="button">刷新积分榜</ActionButton>
          </>
        }
        title="题目管理"
      />
      <FilterBar layout="search">
        <SearchInput shape="rounded" label="搜索题目" onValueChange={q => queryState.update({ q }, { replace: true })} placeholder="名称、分类或编号" value={queryState.params.get('q') ?? ''} />
        <PopoverSelect
          shape="rounded" label="筛选题目分类" value={category ?? ''} onChange={category => queryState.update({ category })}
          options={[{ value: '', label: '全部分类' }, ...challengeCategoryOptions]}
        />
        <PopoverSelect
          shape="rounded" label="筛选题目类型" value={type ?? ''} onChange={type => queryState.update({ type })}
          options={[{ value: '', label: '全部类型' }, ...challengeTypeOptions]}
        />
        <PopoverSelect
          shape="rounded" label="筛选启用状态" value={enabled ?? ''} onChange={enabled => queryState.update({ enabled })}
          options={[{ value: '', label: '全部状态' }, { value: 'true', label: '已启用' }, { value: 'false', label: '未启用' }]}
        />
      </FilterBar>
      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      {challengesRequest.isLoading ? (
        <DataState description="正在读取比赛题目。" loading title="题目列表加载中" />
      ) : (
        <div>
          <DataTable
            caption="CTF 题目管理列表"
            columns={columns}
            emptyDescription="当前条件下没有可展示的题目。"
            emptyTitle="没有匹配题目"
            onRowClick={challenge => openChallenge(challenge.id)}
            rowRef={challenge => list.rowRef(challenge.id)}
            rowKey={challenge => challenge.id ?? challenge.title}
            rows={rows}
          />
          <PaginationBar onPageChange={queryState.setPage} page={page} pageCount={pageCount} total={filtered?.length ?? 0} />
        </div>
      )}
      <ChallengeCreateDialog
        gameId={gameId}
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={challengeId => {
          setCreateOpen(false)
          openChallenge(challengeId)
        }}
      />
      <VNextConfirmDialog message="下次打开积分榜时将重新计算排名。" onClose={() => setFlushOpen(false)} onConfirm={flush} open={flushOpen} title="刷新积分榜缓存？" />
    </PageShell>
  )
}
