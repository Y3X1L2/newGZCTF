import { DoorClosed, DoorOpen, PackageCheck, Power } from 'lucide-react'
import { useState } from 'react'
import { ActionButton, VNextConfirmDialog } from '../../../../shared/Interaction'
import type { TeamLabGameBinding, TeamLabGameRollout } from '../../api/teamlabGameAdminApi'
import { SectionHeader, ToolbarGroup } from '../../../../shared'
import layout from '../../shared/EditorLayout.module.css'
import { rolloutDescription } from './teamLabGamePresentation'

export function TeamLabRolloutControls({
  binding,
  rollout,
  busy,
  configurationDirty,
  onPrepare,
  onAccess,
  onDrain,
}: {
  binding: TeamLabGameBinding | null
  rollout: TeamLabGameRollout | null
  busy: boolean
  configurationDirty: boolean
  onPrepare: () => Promise<void>
  onAccess: (open: boolean) => Promise<void>
  onDrain: () => Promise<void>
}) {
  const [drainOpen, setDrainOpen] = useState(false)
  const prepared = rollout?.status === 'ready'
  const finished = rollout?.status === 'completed' || rollout?.status === 'draining'
  const canPrepare = !prepared && rollout?.status !== 'draining' && rollout?.status !== 'preparing'
  const open = rollout && (rollout.desiredAccessOpen || rollout.counts.accessOpen > 0)
  return (
    <section className={layout.stack}>
      <SectionHeader title={open ? '选手入口开放中' : '选手入口已关闭'}
        description={rollout ? rolloutDescription(rollout.counts) : '为已通过审核的队伍准备独立环境。'} />
      <ToolbarGroup>
        {canPrepare && <ActionButton disabled={!binding?.activeReleaseId || busy || configurationDirty}
          icon={<PackageCheck size={16} />} onClick={onPrepare} tone="primary">提前准备环境</ActionButton>}
        {!finished && open && <ActionButton disabled={busy} icon={<DoorClosed size={16} />} onClick={() => onAccess(false)}>
          {rollout.desiredAccessOpen ? '关闭选手入口' : '重试关闭入口'}
        </ActionButton>}
        {prepared && !open && <ActionButton disabled={busy} icon={<DoorOpen size={16} />} onClick={() => onAccess(true)}
          tone="primary">开放选手入口</ActionButton>}
        {rollout && !finished && <ActionButton disabled={busy} icon={<Power size={16} />} onClick={() => setDrainOpen(true)}
          tone="danger">结束并清理</ActionButton>}
      </ToolbarGroup>
      <VNextConfirmDialog
        confirmLabel="开始清理"
        description="关闭选手入口并删除所有队伍环境。"
        message="各队环境中的修改将被清除。"
        onClose={() => setDrainOpen(false)}
        onConfirm={async () => { await onDrain(); return true }}
        open={drainOpen}
        title="结束比赛环境"
      />
    </section>
  )
}
