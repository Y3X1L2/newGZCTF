import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router'
import { ActionButton, DataState, InlineFeedback, PageShell, VNextConfirmDialog } from '../../../../shared'
import { EditDeleteActions } from '../../shared/TableActions'
import { errorMessage } from '../../../../shared/errors'
import { useVNextPageTitle } from '../../../../shared/useVNextPageTitle'
import { AdminGamePhase, gameOperationsAdminApi } from '../../api'
import {
  AdminDataColumn,
  AdminPageHeader,
  DataTable,
  StatusBadge,
} from '../../shared/AdminWorkbench'
import { formatAdminDate } from '../../shared/adminFormat'
import { GameReadError } from '../GameReadError'
import type { GameAdminOutletContext } from '../GameAdminShell'
import styles from './AdminGamePhasesPage.module.css'
import { useAdminGamePhases } from '../useGameOperations'
import { PhaseEditorDialog } from './PhaseEditorDialog'
import { phaseDurationLabel, phaseLifecycle } from './phaseModel'

function phaseStatusMeta(phase: AdminGamePhase, now: number) {
  const status = phaseLifecycle(phase, now)
  if (status === 'active') return { label: '进行中', tone: 'success' as const }
  if (status === 'scheduled') return { label: '未开始', tone: 'info' as const }
  return { label: '已结束', tone: 'neutral' as const }
}

function PhaseTimes({ phase }: { phase: AdminGamePhase }) {
  return (
    <div className={styles.phaseTimes}>
      <time>{formatAdminDate(phase.startTime, false)}</time>
      <time>至 {formatAdminDate(phase.endTime, false)}</time>
    </div>
  )
}

export function AdminGamePhasesPage() {
  const { game, now } = useOutletContext<GameAdminOutletContext>()
  const gameId = game.id as number
  const request = useAdminGamePhases(gameId)
  const [editorOpen, setEditorOpen] = useState(false)
  const [activePhase, setActivePhase] = useState<AdminGamePhase | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminGamePhase | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  const phases = useMemo(() => [...(request.phases ?? [])].sort((left, right) => left.startTime - right.startTime), [request.phases])

  useVNextPageTitle(`${game.title} · 比赛阶段`)

  const openEditor = (phase: AdminGamePhase | null) => {
    setActivePhase(phase)
    setEditorOpen(true)
  }

  const remove = async () => {
    if (!deleteTarget) return false
    setFeedback(null)
    try {
      await gameOperationsAdminApi.removePhase(deleteTarget.id)
      await request.mutate()
      setFeedback({ tone: 'success', message: `阶段“${deleteTarget.name}”已删除。` })
      return true
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '阶段删除失败。') })
      return false
    }
  }

  const showTimeline = phases.length > 1
  const columns: AdminDataColumn<AdminGamePhase>[] = [
    {
      id: 'name', header: '阶段', width: 'wide',
      cellClassName: showTimeline ? styles.timelineCell : undefined,
      render: phase => (
        <div className={styles.phaseName}>
          {showTimeline && (
            <span
              aria-hidden="true"
              className={styles.phaseMarker}
              data-phase={phaseLifecycle(phase, now)}
              data-first={phase === phases[0]}
              data-last={phase === phases.at(-1)}
            />
          )}
          <strong>{phase.name}</strong>
          <small className={styles.phaseDetail}>#{phase.id} · {phaseDurationLabel(phase)}</small>
          <div className={styles.compactSchedule}>
            <PhaseTimes phase={phase} />
            <span>CTF {phase.ctfEnabled ? '启用' : '关闭'}</span>
          </div>
        </div>
      ),
    },
    {
      id: 'time', header: '起止时间', visibility: 'tablet',
      render: phase => <PhaseTimes phase={phase} />,
    },
    {
      id: 'ctf', header: 'CTF', width: 'compact', visibility: 'tablet',
      render: phase => phase.ctfEnabled ? '启用' : '关闭',
    },
    {
      id: 'status', header: '状态', width: 'compact',
      render: phase => {
        const meta = phaseStatusMeta(phase, now)
        return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
      },
    },
    {
      id: 'action', header: '操作', width: 'compact', align: 'right',
      render: phase => (
        <EditDeleteActions name={phase.name} onEdit={() => openEditor(phase)} onDelete={() => setDeleteTarget(phase)} />
      ),
    },
  ]

  if (request.error) {
    return <GameReadError title="比赛阶段" error={request.error} retry={() => request.mutate()} />
  }

  return (
    <PageShell>
      <AdminPageHeader actions={<ActionButton icon={<Plus size={16} />} onClick={() => openEditor(null)} tone="primary" type="button">新建阶段</ActionButton>} title="比赛阶段" />
      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      {request.isLoading ? <DataState description="正在读取比赛阶段。" loading title="阶段加载中" /> : <DataTable caption="比赛阶段管理列表" columns={columns} emptyDescription="创建阶段后可按时间控制 CTF 操作。" emptyTitle="尚未配置比赛阶段" onRowClick={openEditor} rowKey={(phase) => phase.id} rows={phases} />}
      <PhaseEditorDialog game={game} onClose={() => { setEditorOpen(false); setActivePhase(null) }} onSaved={request.mutate} open={editorOpen} phase={activePhase} phases={phases} />
      <VNextConfirmDialog confirmationText={deleteTarget?.name} description={deleteTarget && phaseLifecycle(deleteTarget) === 'active' ? '该阶段当前正在进行，删除后无法恢复。' : '删除后无法恢复。'} message={deleteTarget ? `将永久删除阶段“${deleteTarget.name}”。` : ''} onClose={() => setDeleteTarget(null)} onConfirm={remove} open={Boolean(deleteTarget)} title="删除比赛阶段？" />
    </PageShell>
  )
}
