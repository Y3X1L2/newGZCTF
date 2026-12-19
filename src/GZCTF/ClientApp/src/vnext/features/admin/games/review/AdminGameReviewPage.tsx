import { Eye } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router'
import { ParticipationEditModel, ParticipationInfoModel, ParticipationStatus } from '@Api'
import { DataState, FilterBar, IconButton, InlineFeedback, PageShell, PopoverSelect, SearchInput } from '../../../../shared'
import { TableIdentity } from '../../shared/TableIdentity'
import { errorMessage } from '../../../../shared/errors'
import { useVNextPageTitle } from '../../../../shared/useVNextPageTitle'
import { gameOperationsAdminApi } from '../../api'
import { AdminDataColumn, AdminPageHeader, DataTable, PaginationBar, StatusBadge } from '../../shared/AdminWorkbench'
import { useAdminLocalPage, useAdminQueryState } from '../../shared/useAdminQueryState'
import { GameReadError } from '../GameReadError'
import type { GameAdminOutletContext } from '../GameAdminShell'
import styles from '../GameOperations.module.css'
import { divisionOptions, participationOptions, participationSearchText, participationStatusMeta } from '../gameOperationsPresentation'
import { useAdminGameDivisions, useAdminGameParticipations } from '../useGameOperations'
import { ParticipationDetailDrawer } from './ParticipationDetailDrawer'

const PAGE_SIZE = 20

export function AdminGameReviewPage() {
  const { game } = useOutletContext<GameAdminOutletContext>()
  const gameId = game.id as number
  const queryState = useAdminQueryState(PAGE_SIZE)
  const [selected, setSelected] = useState<ParticipationInfoModel | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  const participationsRequest = useAdminGameParticipations(gameId)
  const divisionsRequest = useAdminGameDivisions(gameId)
  const status = queryState.params.get('status') as ParticipationStatus | null
  const divisionId = queryState.params.get('division')

  useVNextPageTitle(`${game.title} · 参赛队伍`)

  const filtered = useMemo(() => {
    const keyword = (queryState.params.get('q') ?? '').trim().toLocaleLowerCase('zh-CN')
    return participationsRequest.participations?.filter((participation) =>
      (!keyword || participationSearchText(participation).includes(keyword)) &&
      (!status || participation.status === status) &&
      (!divisionId || participation.divisionId?.toString() === divisionId)
    )
  }, [divisionId, participationsRequest.participations, queryState.params, status])
  const { page, pageCount, rows } = useAdminLocalPage(filtered, queryState, PAGE_SIZE)
  const divisionMap = useMemo(() => new Map((divisionsRequest.divisions ?? []).map((division) => [division.id, division.name])), [divisionsRequest.divisions])

  const save = async (participationId: number, payload: ParticipationEditModel) => {
    setFeedback(null)
    try {
      await gameOperationsAdminApi.updateParticipation(participationId, payload)
      await participationsRequest.mutate()
      setFeedback({ tone: 'success', message: '报名状态已更新并从服务器重新读取。' })
      return true
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '参赛队伍更新失败。') })
      return false
    }
  }

  const columns: AdminDataColumn<ParticipationInfoModel>[] = [
    {
      id: 'team', header: '战队', width: 'wide',
      render: participation => <TableIdentity title={participation.team.name ?? '未命名战队'}
        detail={`报名 #${participation.id} · 战队 #${participation.team.id ?? '—'}`} />,
    },
    { id: 'members', header: '成员', width: 'compact', visibility: 'tablet', render: (participation) => <span className={styles.mono}>{participation.registeredMembers.length} / {participation.team.members?.length ?? 0}</span> },
    { id: 'division', header: '赛区', width: 'medium', visibility: 'desktop', render: (participation) => participation.divisionId ? divisionMap.get(participation.divisionId) ?? `未知赛区 #${participation.divisionId}` : '未分配' },
    { id: 'status', header: '状态', width: 'compact', render: (participation) => { const meta = participationStatusMeta(participation.status); return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge> } },
    { id: 'action', header: '操作', width: 'compact', align: 'right', render: (participation) => <IconButton label={`查看 ${participation.team.name ?? '战队'} 报名详情`} size="sm" shape="rounded" tone="ghost" onClick={() => setSelected(participation)}><Eye size={16} /></IconButton> },
  ]

  const loading = participationsRequest.isLoading || divisionsRequest.isLoading
  const loadError = participationsRequest.error || divisionsRequest.error

  if (loadError) {
    return <GameReadError title="参赛队伍" error={loadError} retry={() => Promise.allSettled([participationsRequest.mutate(), divisionsRequest.mutate()])} />
  }

  return (
    <PageShell>
      <AdminPageHeader title="参赛队伍" />
      <FilterBar layout="search">
        <SearchInput shape="rounded" label="搜索报名战队或成员" onValueChange={q => queryState.update({ q }, { replace: true })} placeholder="战队、成员或报名编号" value={queryState.params.get('q') ?? ''} />
        <PopoverSelect
          shape="rounded" label="筛选报名状态" value={status ?? ''} onChange={status => queryState.update({ status })}
          options={[{ value: '', label: '全部状态' }, ...participationOptions]}
        />
        <PopoverSelect
          shape="rounded" label="筛选报名赛区" value={divisionId ?? ''} onChange={division => queryState.update({ division })}
          options={[{ value: '', label: '全部赛区' }, ...divisionOptions(divisionsRequest.divisions)]}
        />
      </FilterBar>
      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      {loading ? <DataState description="正在读取战队、成员和赛区。" loading title="报名数据加载中" /> : <div><DataTable caption="比赛参赛队伍列表" columns={columns} emptyDescription="当前筛选条件下没有报名记录。" emptyTitle="没有匹配报名" onRowClick={setSelected} rowKey={(participation) => participation.id} rows={rows} /><PaginationBar onPageChange={queryState.setPage} page={page} pageCount={pageCount} total={filtered?.length ?? 0} /></div>}
      <ParticipationDetailDrawer divisions={divisionsRequest.divisions ?? []} onClose={() => setSelected(null)} onSave={save} open={Boolean(selected)} participation={selected} />
    </PageShell>
  )
}
