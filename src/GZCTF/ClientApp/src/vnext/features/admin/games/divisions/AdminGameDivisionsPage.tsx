import { Copy, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router'
import { Division, GamePermission } from '@Api'
import { hasGameSection } from '../gameSections'
import { IconButton, ActionButton, DataState, InlineFeedback, PageShell, VNextConfirmDialog } from '../../../../shared'
import { TableIdentity } from '../../shared/TableIdentity'
import { EditDeleteActions } from '../../shared/TableActions'
import { errorMessage } from '../../../../shared/errors'
import { useVNextPageTitle } from '../../../../shared/useVNextPageTitle'
import { gameOperationsAdminApi } from '../../api'
import { AdminDataColumn, AdminPageHeader, DataTable, StatusBadge } from '../../shared/AdminWorkbench'
import { GameReadError } from '../GameReadError'
import type { GameAdminOutletContext } from '../GameAdminShell'
import styles from '../GameOperations.module.css'
import { useAdminGameChallenges } from '../useAdminGames'
import { useAdminGameDivisions } from '../useGameOperations'
import { DivisionEditorDrawer } from './DivisionEditorDrawer'
import { divisionPermissionSummary, hasGamePermission } from './divisionModel'

export function AdminGameDivisionsPage() {
  const { game } = useOutletContext<GameAdminOutletContext>()
  const gameId = game.id as number
  const divisionsRequest = useAdminGameDivisions(gameId)
  const ctf = hasGameSection(game.gameType, 'challenges')
  const challengesRequest = useAdminGameChallenges(ctf ? gameId : 0)
  const [editorOpen, setEditorOpen] = useState(false)
  const [activeDivision, setActiveDivision] = useState<Division | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Division | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  const divisions = useMemo(() => [...(divisionsRequest.divisions ?? [])].sort((left, right) => left.name.localeCompare(right.name, 'zh-CN')), [divisionsRequest.divisions])

  useVNextPageTitle(`${game.title} · 赛区管理`)

  const openEditor = (division: Division | null) => {
    setActiveDivision(division)
    setEditorOpen(true)
  }

  const copyInviteCode = async (division: Division) => {
    if (!division.inviteCode) return
    try {
      await navigator.clipboard.writeText(division.inviteCode)
      setFeedback({ tone: 'success', message: `赛区“${division.name}”的邀请码已复制。` })
    } catch {
      setFeedback({ tone: 'danger', message: '浏览器拒绝访问剪贴板。' })
    }
  }

  const remove = async () => {
    if (!deleteTarget) return false
    setFeedback(null)
    try {
      await gameOperationsAdminApi.removeDivision(gameId, deleteTarget.id)
      await divisionsRequest.mutate()
      setFeedback({ tone: 'success', message: `赛区“${deleteTarget.name}”已删除。` })
      return true
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '赛区删除失败。') })
      return false
    }
  }

  const columns: AdminDataColumn<Division>[] = [
    {
      id: 'division', header: '赛区', width: 'wide',
      render: division => <TableIdentity title={division.name}
        detail={`#${division.id} · ${division.inviteCode ? '需要邀请码' : '无赛区邀请码'}`} />,
    },
    {
      id: 'review', header: '报名审核', width: 'medium',
      render: division => {
        const review = hasGamePermission(division.defaultPermissions, GamePermission.RequireReview)
        return <StatusBadge tone={review ? 'warning' : 'success'}>{review ? '需要审核' : '自动处理'}</StatusBadge>
      },
    },
    { id: 'permissions', header: '默认权限', width: 'wide', visibility: 'desktop',
      render: division => divisionPermissionSummary(division.defaultPermissions) },
    { id: 'overrides', header: '题目覆盖', width: 'compact', visibility: 'tablet',
      render: division => <span className={styles.mono}>{division.challengeConfigs?.length ?? 0}</span> },
    {
      id: 'action', header: '操作', width: 'compact', align: 'right',
      render: division => (
        <EditDeleteActions name={division.name} onEdit={() => openEditor(division)} onDelete={() => setDeleteTarget(division)}>
          {division.inviteCode && <IconButton label={`复制 ${division.name} 邀请码`} size="sm" shape="rounded"
            tone="ghost" onClick={() => void copyInviteCode(division)}><Copy size={16} /></IconButton>}
        </EditDeleteActions>
      ),
    },
  ]

  const loading = divisionsRequest.isLoading || (ctf && challengesRequest.isLoading)
  const loadError = divisionsRequest.error || (ctf ? challengesRequest.error : null)

  if (loadError) {
    return <GameReadError title="赛区管理" error={loadError} retry={() => Promise.allSettled([divisionsRequest.mutate(), challengesRequest.mutate()])} />
  }

  return (
    <PageShell>
      <AdminPageHeader actions={<ActionButton icon={<Plus size={16} />} onClick={() => openEditor(null)} tone="primary" type="button">新建赛区</ActionButton>} title="赛区管理" />
      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      {loading ? <DataState description="正在读取赛区和题目权限。" loading title="赛区加载中" /> : <DataTable caption="比赛赛区管理列表" columns={columns} emptyDescription="创建赛区后可配置报名和题目访问策略。" emptyTitle="尚未配置赛区" onRowClick={openEditor} rowKey={(division) => division.id} rows={divisions} />}
      <DivisionEditorDrawer challenges={challengesRequest.challenges ?? []} division={activeDivision} game={game} onClose={() => { setEditorOpen(false); setActiveDivision(null) }} onSaved={divisionsRequest.mutate} open={editorOpen} />
      <VNextConfirmDialog confirmationText={deleteTarget?.name} description="已报名队伍引用该赛区时，服务端可能拒绝删除。" message={deleteTarget ? `将永久删除赛区“${deleteTarget.name}”及其题目权限配置。` : ''} onClose={() => setDeleteTarget(null)} onConfirm={remove} open={Boolean(deleteTarget)} title="删除比赛赛区？" />
    </PageShell>
  )
}
