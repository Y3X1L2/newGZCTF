import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router'
import { GameNotice } from '@Api'
import { FilterBar, ActionButton, DataState, InlineFeedback, PageShell, VNextConfirmDialog, SearchInput } from '../../../../shared'
import { TableIdentity } from '../../shared/TableIdentity'
import { EditDeleteActions } from '../../shared/TableActions'
import { errorMessage } from '../../../../shared/errors'
import { useVNextPageTitle } from '../../../../shared/useVNextPageTitle'
import { gameOperationsAdminApi } from '../../api'
import { AdminDataColumn, AdminPageHeader, DataTable, ToolbarGroup } from '../../shared/AdminWorkbench'
import { formatAdminDate } from '../../shared/adminFormat'
import { GameReadError } from '../GameReadError'
import type { GameAdminOutletContext } from '../GameAdminShell'
import styles from '../GameOperations.module.css'
import { noticeContent, noticeSummary } from '../gameOperationsPresentation'
import { useAdminGameNotices } from '../useGameOperations'
import { GameNoticeDialog } from './GameNoticeDialog'

export function AdminGameNoticesPage() {
  const { game } = useOutletContext<GameAdminOutletContext>()
  const gameId = game.id as number
  const request = useAdminGameNotices(gameId)
  const [query, setQuery] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [activeNotice, setActiveNotice] = useState<GameNotice | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<GameNotice | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  const notices = useMemo(() => [...(request.notices ?? [])].sort((left, right) => right.time - left.time), [request.notices])
  const filtered = useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase('zh-CN')
    return notices.filter((notice) => !keyword || noticeContent(notice).toLocaleLowerCase('zh-CN').includes(keyword) || notice.id.toString().includes(keyword))
  }, [notices, query])

  useVNextPageTitle(`${game.title} · 比赛公告`)

  const openEditor = (notice: GameNotice | null) => {
    setActiveNotice(notice)
    setEditorOpen(true)
  }

  const remove = async () => {
    if (!deleteTarget) return false
    setFeedback(null)
    try {
      await gameOperationsAdminApi.removeNotice(gameId, deleteTarget.id)
      await request.mutate()
      setFeedback({ tone: 'success', message: '比赛公告已删除。' })
      return true
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '比赛公告删除失败。') })
      return false
    }
  }

  const columns: AdminDataColumn<GameNotice>[] = [
    {
      id: 'content', header: '公告内容', width: 'wide',
      render: notice => <TableIdentity title={noticeSummary(notice)}
        detail={<>公告 #{notice.id}<span className={styles.mobileTime}> · {formatAdminDate(notice.time, false)}</span></>} />,
    },
    { id: 'time', header: '发布时间', width: 'medium', visibility: 'tablet',
      render: notice => <time className={styles.mono}>{formatAdminDate(notice.time, false)}</time> },
    {
      id: 'action', header: '操作', width: 'compact', align: 'right',
      render: notice => <EditDeleteActions name={`公告 #${notice.id}`}
        onEdit={() => openEditor(notice)} onDelete={() => setDeleteTarget(notice)} />,
    },
  ]

  if (request.error) {
    return <GameReadError title="比赛公告" error={request.error} retry={() => request.mutate()} />
  }

  return (
    <PageShell>
      <AdminPageHeader actions={<ActionButton icon={<Plus size={16} />} onClick={() => openEditor(null)} tone="primary" type="button">发布公告</ActionButton>} title="比赛公告" />
      <FilterBar><ToolbarGroup grow><SearchInput shape="rounded" label="搜索比赛公告" onValueChange={setQuery} placeholder="公告内容或编号" value={query} /></ToolbarGroup></FilterBar>
      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      {request.isLoading ? <DataState description="正在读取比赛公告。" loading title="公告加载中" /> : <DataTable caption="比赛公告管理列表" columns={columns} emptyDescription="发布公告后会显示在选手比赛工作区。" emptyTitle="尚未发布比赛公告" onRowClick={openEditor} rowKey={(notice) => notice.id} rows={filtered} />}
      <GameNoticeDialog gameId={gameId} notice={activeNotice} onClose={() => { setEditorOpen(false); setActiveNotice(null) }} onSaved={request.mutate} open={editorOpen} />
      <VNextConfirmDialog description="删除后选手端将不再返回该公告。" message={deleteTarget ? `将删除公告“${noticeSummary(deleteTarget, 80)}”。` : ''} onClose={() => setDeleteTarget(null)} onConfirm={remove} open={Boolean(deleteTarget)} title="删除比赛公告？" />
    </PageShell>
  )
}
